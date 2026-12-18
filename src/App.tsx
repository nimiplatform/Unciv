import { useEffect, useMemo, useRef, useState } from 'react';
import {
  advanceTurn,
  enactCouncilDirective,
  fortifyUnit,
  foundCity,
  getAttackableTargets,
  getReachableHexes,
  hexKey,
  improveTile,
  moveUnit,
  PRODUCTION_MAP,
  resolveCombat,
  selectResearch,
  setCityProduction,
  TECH_MAP,
  type AxialCoord,
  type CampaignState,
  type CivCity,
  type CivUnit,
  type CouncilDirective,
  type HexTile,
  type ImprovementType,
  type ProductionItemId,
  type ScenarioId,
  type TechId,
} from '@/core/civ';
import { createScenarioCampaign } from '@/core/presets';
import {
  loadCampaignState,
  parseCampaignJson,
  saveCampaignState,
  serializeCampaignJson,
} from '@/core/storage';
import { CommandSidebar } from '@/components/CommandSidebar';
import { HexMapCanvas } from '@/components/HexMapCanvas';
import { ImperialCouncilDrawer } from '@/components/ImperialCouncilDrawer';
import { TechTreeModal } from '@/components/TechTreeModal';
import { TopResourceBar } from '@/components/TopResourceBar';
import { attachUncivIntegrationProvider } from '@/nimi/campaigns-provider';
import { attachPassiveNimiLifecycle, type RequireRuntimeFn } from '@/nimi/runtime';

export interface AppProps {
  readonly requireRuntimeFn?: RequireRuntimeFn;
}

export function App({ requireRuntimeFn }: AppProps) {
  const [state, setState] = useState<CampaignState>(() => loadCampaignState());
  const stateRef = useRef<CampaignState>(state);
  stateRef.current = state;

  const [selectedTileKey, setSelectedTileKey] = useState<string | null>(() => {
    const firstUnit = state.units.find((u) => u.owner === state.playerFaction);
    if (firstUnit) return hexKey(firstUnit.q, firstUnit.r);
    const capital = state.cities.find((c) => c.owner === state.playerFaction);
    return capital ? hexKey(capital.q, capital.r) : null;
  });

  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(() => {
    return state.units.find((u) => u.owner === state.playerFaction)?.id ?? null;
  });

  const [selectedCityId, setSelectedCityId] = useState<string | null>(() => {
    return state.cities.find((c) => c.owner === state.playerFaction)?.id ?? null;
  });

  const [techModalOpen, setTechModalOpen] = useState(false);
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [theme, setTheme] = useState<'auto' | 'light' | 'dark'>('auto');

  // Auto-persist local-first campaign state
  useEffect(() => {
    saveCampaignState(state);
  }, [state]);

  // Apply surface theme attribute cleanly for `surface_tone: auto`
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'auto') {
      root.removeAttribute('data-theme');
    } else {
      root.setAttribute('data-theme', theme);
    }
  }, [theme]);

  // Passive Nimi v2 lifecycle & integration provider (never prompts on startup)
  useEffect(() => {
    const detachLifecycle = attachPassiveNimiLifecycle({});
    const detachProvider = attachUncivIntegrationProvider({
      store: { readState: () => stateRef.current },
    });
    return () => {
      detachLifecycle();
      detachProvider();
    };
  }, []);

  const selectedTile = useMemo(
    () => state.tiles.find((t) => t.key === selectedTileKey) ?? null,
    [state.tiles, selectedTileKey],
  );

  const selectedUnit = useMemo(
    () => state.units.find((u) => u.id === selectedUnitId) ?? null,
    [state.units, selectedUnitId],
  );

  const selectedCity = useMemo(
    () => state.cities.find((c) => c.id === selectedCityId) ?? null,
    [state.cities, selectedCityId],
  );

  const reachableHexes = useMemo(() => {
    if (!selectedUnit || selectedUnit.owner !== state.playerFaction) {
      return new Map();
    }
    return getReachableHexes(state, selectedUnit.id);
  }, [state, selectedUnit]);

  const attackTargets = useMemo(() => {
    if (!selectedUnit || selectedUnit.owner !== state.playerFaction) {
      return [];
    }
    return getAttackableTargets(state, selectedUnit.id);
  }, [state, selectedUnit]);

  const handleClickTile = (tile: HexTile) => {
    setStatusBanner(null);

    // 1. If a player unit is active and clicked hex is an attackable target -> resolve combat
    if (selectedUnit && selectedUnit.owner === state.playerFaction) {
      const target = attackTargets.find((t) => t.key === tile.key);
      if (target) {
        const res = resolveCombat(state, selectedUnit.id, tile);
        if (res) {
          setState(res.state);
          setStatusBanner(res.summary);
          setSelectedTileKey(tile.key);
          if (res.attackerDefeated) {
            setSelectedUnitId(null);
          }
          return;
        }
      }

      // 2. If clicked hex is reachable -> move selected unit there
      if (reachableHexes.has(tile.key)) {
        const moved = moveUnit(state, selectedUnit.id, tile);
        setState(moved);
        setSelectedTileKey(tile.key);
        return;
      }
    }

    // 3. Otherwise inspect clicked tile, selecting unit/city on that hex
    setSelectedTileKey(tile.key);
    const unitOnHex = state.units.find(
      (u) =>
        u.q === tile.q &&
        u.r === tile.r &&
        (u.owner === state.playerFaction || tile.visibility === 'visible'),
    );
    setSelectedUnitId(unitOnHex?.id ?? null);

    const cityOnHex = state.cities.find(
      (c) =>
        c.q === tile.q &&
        c.r === tile.r &&
        tile.visibility !== 'unexplored',
    );
    if (cityOnHex) {
      setSelectedCityId(cityOnHex.id);
    }
  };

  const handleSelectUnit = (unit: CivUnit) => {
    setSelectedUnitId(unit.id);
    setSelectedTileKey(hexKey(unit.q, unit.r));
    setStatusBanner(null);
  };

  const handleSelectCity = (city: CivCity) => {
    setSelectedCityId(city.id);
    setSelectedTileKey(hexKey(city.q, city.r));
    setStatusBanner(null);
  };

  const handleFoundCity = (unitId: string) => {
    const next = foundCity(state, unitId);
    if (next !== state) {
      const newestCity = next.cities[next.cities.length - 1];
      setState(next);
      setSelectedUnitId(null);
      if (newestCity) {
        setSelectedCityId(newestCity.id);
        setSelectedTileKey(hexKey(newestCity.q, newestCity.r));
        setStatusBanner(`Founded ${newestCity.name}!`);
      }
    }
  };

  const handleImproveTile = (unitId: string, improvement: ImprovementType) => {
    const next = improveTile(state, unitId, improvement);
    if (next !== state) {
      setState(next);
      setStatusBanner(
        `Constructed ${improvement === 'farm' ? 'Farm' : 'Mine'} improvement.`,
      );
    }
  };

  const handleFortifyUnit = (unitId: string) => {
    setState((prev) => fortifyUnit(prev, unitId));
    setStatusBanner('Unit fortified (+25% defense & accelerated healing).');
  };

  const handleAttackTarget = (attackerId: string, coord: AxialCoord) => {
    const res = resolveCombat(state, attackerId, coord);
    if (res) {
      setState(res.state);
      setStatusBanner(res.summary);
      if (res.attackerDefeated) setSelectedUnitId(null);
    }
  };

  const handleSetCityProduction = (cityId: string, itemId: ProductionItemId) => {
    setState((prev) => setCityProduction(prev, cityId, itemId));
  };

  const handleSelectTech = (techId: TechId) => {
    setState((prev) => selectResearch(prev, techId));
    setStatusBanner(`Research switched to ${TECH_MAP[techId].name}.`);
  };

  const handleNextTurn = () => {
    const next = advanceTurn(state);
    setState(next);
    setStatusBanner(`Turn ${next.turn} begins. Units refreshed and yields collected.`);
    if (selectedUnitId && !next.units.some((u) => u.id === selectedUnitId)) {
      setSelectedUnitId(null);
    }
  };

  const handleSwitchScenario = (scenarioId: ScenarioId) => {
    const fresh = createScenarioCampaign(scenarioId);
    setState(fresh);
    const firstUnit = fresh.units.find((u) => u.owner === fresh.playerFaction);
    const capital = fresh.cities.find((c) => c.owner === fresh.playerFaction);
    setSelectedUnitId(firstUnit?.id ?? null);
    setSelectedCityId(capital?.id ?? null);
    setSelectedTileKey(
      firstUnit
        ? hexKey(firstUnit.q, firstUnit.r)
        : capital
          ? hexKey(capital.q, capital.r)
          : null,
    );
    setStatusBanner(`Loaded scenario: ${fresh.scenarioName}.`);
  };

  const handleExportJson = () => {
    const json = serializeCampaignJson(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `unciv-${state.scenarioId}-turn-${state.turn}.unciv.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusBanner(`Exported Turn ${state.turn} campaign JSON.`);
  };

  const handleImportJson = (raw: string) => {
    const parsed = parseCampaignJson(raw);
    if (!parsed.ok) {
      setStatusBanner(parsed.error);
      return;
    }
    setState(parsed.state);
    const firstUnit = parsed.state.units.find(
      (u) => u.owner === parsed.state.playerFaction,
    );
    const capital = parsed.state.cities.find(
      (c) => c.owner === parsed.state.playerFaction,
    );
    setSelectedUnitId(firstUnit?.id ?? null);
    setSelectedCityId(capital?.id ?? null);
    setSelectedTileKey(
      firstUnit
        ? hexKey(firstUnit.q, firstUnit.r)
        : capital
          ? hexKey(capital.q, capital.r)
          : null,
    );
    setStatusBanner(`Loaded campaign "${parsed.state.scenarioName}" (Turn ${parsed.state.turn}).`);
  };

  const handleEnactDirective = (directive: CouncilDirective): string => {
    const result = enactCouncilDirective(stateRef.current, directive, selectedCityId);
    setState(result.state);
    const parts: string[] = [];
    if (result.appliedTechId) {
      parts.push(`Research -> ${TECH_MAP[result.appliedTechId].name}`);
    }
    if (result.appliedProduction && result.targetCityName) {
      parts.push(
        `${result.targetCityName} -> ${PRODUCTION_MAP[result.appliedProduction].name}`,
      );
    }
    const summary =
      parts.length > 0
        ? `Council Decree enacted (${parts.join(' · ')}) and inscribed in the Imperial Chronicle.`
        : 'Council Decree inscribed in the Imperial Chronicle.';
    setStatusBanner(summary);
    return summary;
  };

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[var(--civ-bg)] text-[var(--civ-text)]">
      <TopResourceBar
        state={state}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onSwitchScenario={handleSwitchScenario}
        onOpenTechTree={() => setTechModalOpen(true)}
        onOpenAiCouncil={() => setAiDrawerOpen(true)}
        onNextTurn={handleNextTurn}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
      />

      <main className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
        <div className="min-h-0 flex-1 overflow-hidden">
          <HexMapCanvas
            state={state}
            selectedTileKey={selectedTileKey}
            selectedUnitId={selectedUnitId}
            reachableHexes={reachableHexes}
            attackTargets={attackTargets}
            onClickTile={handleClickTile}
          />
        </div>

        <CommandSidebar
          state={state}
          selectedTile={selectedTile}
          selectedUnit={selectedUnit}
          selectedCity={selectedCity}
          attackTargets={attackTargets}
          statusBanner={statusBanner}
          onSelectUnit={handleSelectUnit}
          onSelectCity={handleSelectCity}
          onFoundCity={handleFoundCity}
          onImproveTile={handleImproveTile}
          onFortifyUnit={handleFortifyUnit}
          onAttackTarget={handleAttackTarget}
          onSetCityProduction={handleSetCityProduction}
        />
      </main>

      <TechTreeModal
        open={techModalOpen}
        state={state}
        onSelectTech={handleSelectTech}
        onClose={() => setTechModalOpen(false)}
      />

      <ImperialCouncilDrawer
        open={aiDrawerOpen}
        state={state}
        onClose={() => setAiDrawerOpen(false)}
        onEnactDirective={handleEnactDirective}
        requireRuntimeFn={requireRuntimeFn}
      />
    </div>
  );
}
