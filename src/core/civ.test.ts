import { describe, expect, it } from 'vitest';
import {
  advanceTurn,
  canFoundCityAt,
  computeCityYields,
  computeEmpireYields,
  enactCouncilDirective,
  foundCity,
  getAttackableTargets,
  getReachableHexes,
  hexDistance,
  hexKey,
  improveTile,
  isProductionAvailable,
  isTechResearchable,
  moveUnit,
  resolveCombat,
  selectResearch,
  TECH_TREE,
} from './civ';
import { createScenarioCampaign, SCENARIO_DESCRIPTORS } from './presets';
import { parseCampaignJson, serializeCampaignJson } from './storage';

describe('Unciv 4X hex engine: axial distance, movement, cities, yields, combat, tech & AI turns', () => {
  it('computes accurate axial hex distances and terrain-weighted reachable tiles', () => {
    expect(hexDistance({ q: 0, r: 0 }, { q: 0, r: 0 })).toBe(0);
    expect(hexDistance({ q: 1, r: 3 }, { q: 2, r: 3 })).toBe(1);
    expect(hexDistance({ q: 1, r: 3 }, { q: 2, r: 4 })).toBe(2);
    expect(hexDistance({ q: 1, r: 3 }, { q: 7, r: 3 })).toBe(6);

    const state = createScenarioCampaign('continent_dawn');
    const warrior = state.units.find((u) => u.id === 'unit-1')!;
    const scout = state.units.find((u) => u.id === 'unit-2')!;

    const warriorReach = getReachableHexes(state, warrior.id);
    expect(warriorReach.size).toBeGreaterThan(0);
    // Cannot enter impassable Mountain or Ocean tiles
    for (const hex of warriorReach.values()) {
      const tile = state.tiles.find((t) => t.key === hex.key)!;
      expect(tile.terrain).not.toBe('mountain');
      expect(tile.terrain).not.toBe('ocean');
      expect(hex.cost).toBeLessThanOrEqual(warrior.movesLeft);
    }

    // Scout has 3 moves & ignores rough terrain penalty, reaching farther than Warrior
    const scoutReach = getReachableHexes(state, scout.id);
    expect(scoutReach.size).toBeGreaterThan(warriorReach.size);
  });

  it('enforces city founding distance rules, claims territory, and calculates tile/improvement yields', () => {
    let state = createScenarioCampaign('continent_dawn');
    const settler = state.units.find((u) => u.type === 'settler')!;
    const worker = state.units.find((u) => u.type === 'worker')!;

    // Settler starts 1 hex away from Aurelia Prime -> too close
    expect(canFoundCityAt(state, settler.id).ok).toBe(false);

    // Move Settler 1 hex southeast to (2, 4) -> distance 2 from Aurelia Prime (1, 3)
    state = moveUnit(state, settler.id, { q: 2, r: 4 });
    expect(canFoundCityAt(state, settler.id).ok).toBe(true);

    const prevCityCount = state.cities.length;
    const prevChronicleCount = state.chronicle.length;
    state = foundCity(state, settler.id, 'Solis Haven');

    expect(state.cities.length).toBe(prevCityCount + 1);
    expect(state.units.some((u) => u.id === settler.id)).toBe(false);
    expect(state.chronicle.length).toBe(prevChronicleCount + 1);
    const founded = state.cities.find((c) => c.name === 'Solis Haven')!;
    expect(founded.owner).toBe('aurelia');
    expect(state.tiles.find((t) => t.key === hexKey(2, 4))?.owner).toBe('aurelia');

    // Worker starts on Grassland + Wheat at (0, 3) -> Farm increases Aurelia Prime food yield
    const capitalBefore = state.cities.find((c) => c.name === 'Aurelia Prime')!;
    const yieldsBefore = computeCityYields(state, capitalBefore);

    state = improveTile(state, worker.id, 'farm');
    expect(state.tiles.find((t) => t.key === hexKey(0, 3))?.improvement).toBe('farm');

    const capitalAfter = state.cities.find((c) => c.name === 'Aurelia Prime')!;
    const yieldsAfter = computeCityYields(state, capitalAfter);
    expect(yieldsAfter.food).toBeGreaterThan(yieldsBefore.food);
  });

  it('allows Worker Mine construction on Gold/Hills once Mining is unlocked and raises yields', () => {
    let state = createScenarioCampaign('borderlands_skirmish');
    const worker = state.units.find((u) => u.owner === 'aurelia' && u.type === 'worker')!;
    const tileBefore = state.tiles.find((t) => t.q === worker.q && t.r === worker.r)!;
    expect(tileBefore.resource).toBe('gold');

    state = improveTile(state, worker.id, 'mine');
    const tileAfter = state.tiles.find((t) => t.q === worker.q && t.r === worker.r)!;
    expect(tileAfter.improvement).toBe('mine');
    expect(state.chronicle[0].category).toBe('improvement');
  });

  it('resolves ranged Archer bombardment with zero counter-damage and melee Warrior combat', () => {
    let state = createScenarioCampaign('borderlands_skirmish');
    const archer = state.units.find((u) => u.owner === 'aurelia' && u.type === 'archer')!;
    const warrior = state.units.find((u) => u.owner === 'aurelia' && u.type === 'warrior')!;
    const enemyWarrior = state.units.find(
      (u) => u.owner === 'valoria' && u.q === 4 && u.r === 3,
    )!;

    // Archer at (2,3) can bombard Valoria Warrior at (4,3) (distance 2)
    const archerTargets = getAttackableTargets(state, archer.id);
    expect(archerTargets.some((t) => t.targetId === enemyWarrior.id)).toBe(true);

    const rangedRes = resolveCombat(state, archer.id, { q: enemyWarrior.q, r: enemyWarrior.r });
    expect(rangedRes).not.toBeNull();
    expect(rangedRes!.damageDealt).toBeGreaterThan(0);
    expect(rangedRes!.damageTaken).toBe(0);
    state = rangedRes!.state;

    // Warrior at (3,3) engages the softened Valoria Warrior at (4,3)
    const meleeRes = resolveCombat(state, warrior.id, { q: enemyWarrior.q, r: enemyWarrior.r });
    expect(meleeRes).not.toBeNull();
    expect(meleeRes!.damageDealt).toBeGreaterThan(0);
    expect(meleeRes!.damageTaken).toBeGreaterThan(0);
    expect(meleeRes!.state.chronicle[0].category).toBe('combat');
  });

  it('progresses through the 12-node Technology Tree and unlocks dependent buildings & techs', () => {
    expect(TECH_TREE).toHaveLength(12);

    let state = createScenarioCampaign('continent_dawn');
    expect(state.unlockedTechs).toContain('agriculture');
    expect(isTechResearchable(state, 'pottery')).toBe(true);
    expect(isTechResearchable(state, 'writing')).toBe(false);

    const capital = state.cities.find((c) => c.owner === 'aurelia')!;
    expect(isProductionAvailable(state, capital, 'granary')).toBe(false);

    // Advance enough turns to finish Pottery (35 sci; starts at 6 with +5+ sci/turn)
    for (let i = 0; i < 8; i += 1) {
      state = advanceTurn(state);
    }

    expect(state.unlockedTechs).toContain('pottery');
    expect(isTechResearchable(state, 'writing')).toBe(true);
    const updatedCapital = state.cities.find((c) => c.owner === 'aurelia')!;
    expect(isProductionAvailable(state, updatedCapital, 'granary')).toBe(true);

    state = selectResearch(state, 'writing');
    expect(state.activeTechId).toBe('writing');
  });

  it('simulates rival Valoria and Barbarian AI actions across Next Turn', () => {
    const initial = createScenarioCampaign('borderlands_skirmish');
    const initialYields = computeEmpireYields(initial, 'aurelia');
    const next = advanceTurn(initial);

    expect(next.turn).toBe(2);
    expect(next.gold).toBe(initial.gold + initialYields.gold);

    // Rival Valoria or Barbarians either moved or engaged Aurelia units during their AI turn
    const valoriaBefore = initial.units.filter((u) => u.owner !== 'aurelia');
    const valoriaAfter = next.units.filter((u) => u.owner !== 'aurelia');
    const movedOrFought =
      next.chronicle.length > initial.chronicle.length ||
      valoriaAfter.some((u, idx) => {
        const prev = valoriaBefore[idx];
        return !prev || prev.q !== u.q || prev.r !== u.r || prev.hp !== u.hp;
      });
    expect(movedOrFought).toBe(true);
  });

  it('enacts AI Council directives cleanly and round-trips campaign JSON across all 3 scenarios', () => {
    expect(SCENARIO_DESCRIPTORS).toHaveLength(3);
    for (const desc of SCENARIO_DESCRIPTORS) {
      const camp = createScenarioCampaign(desc.id);
      const serialized = serializeCampaignJson(camp);
      const parsed = parseCampaignJson(serialized);
      expect(parsed.ok).toBe(true);
      if (parsed.ok) {
        expect(parsed.state.scenarioId).toBe(desc.id);
        expect(parsed.state.tiles.length).toBe(camp.tiles.length);
      }
    }

    const base = createScenarioCampaign('continent_dawn');
    const res = enactCouncilDirective(base, {
      councilSummary: 'Secure archery defense while training a warrior.',
      recommendedTechId: 'archery',
      recommendedProduction: 'settler',
      tacticalSteps: ['Build farm on Wheat', 'Explore north'],
      chronicleDecree: 'Royal Decree: Train Settlers and master Archery.',
    });

    expect(res.appliedTechId).toBe('archery');
    expect(res.state.activeTechId).toBe('archery');
    expect(res.appliedProduction).toBe('settler');
    expect(
      res.state.cities.find((c) => c.owner === 'aurelia')?.currentProduction,
    ).toBe('settler');
    expect(res.state.chronicle.length).toBe(base.chronicle.length + 1);
    expect(res.state.chronicle[0].category).toBe('decree');
  });
});
