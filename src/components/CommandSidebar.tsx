import {
  Building2,
  Coins,
  FlaskConical,
  Hammer,
  MapPin,
  Pickaxe,
  ScrollText,
  Shield,
  Swords,
  Tractor,
  Wheat,
} from 'lucide-react';
import {
  canFoundCityAt,
  canImproveTile,
  cityFoodThreshold,
  computeCityYields,
  computeTileYields,
  factionDisplayName,
  isProductionAvailable,
  PRODUCTION_CATALOG,
  PRODUCTION_MAP,
  RESOURCE_META,
  TECH_MAP,
  TERRAIN_META,
  UNIT_SPECS,
  type AxialCoord,
  type CampaignState,
  type CivCity,
  type CivUnit,
  type CombatTarget,
  type HexTile,
  type ImprovementType,
  type ProductionItemId,
} from '@/core/civ';

interface CommandSidebarProps {
  readonly state: CampaignState;
  readonly selectedTile: HexTile | null;
  readonly selectedUnit: CivUnit | null;
  readonly selectedCity: CivCity | null;
  readonly attackTargets: readonly CombatTarget[];
  readonly statusBanner: string | null;
  readonly onSelectUnit: (unit: CivUnit) => void;
  readonly onSelectCity: (city: CivCity) => void;
  readonly onFoundCity: (unitId: string) => void;
  readonly onImproveTile: (unitId: string, improvement: ImprovementType) => void;
  readonly onFortifyUnit: (unitId: string) => void;
  readonly onAttackTarget: (attackerId: string, coord: AxialCoord) => void;
  readonly onSetCityProduction: (cityId: string, itemId: ProductionItemId) => void;
}

export function CommandSidebar({
  state,
  selectedTile,
  selectedUnit,
  selectedCity,
  attackTargets,
  statusBanner,
  onSelectUnit,
  onSelectCity,
  onFoundCity,
  onImproveTile,
  onFortifyUnit,
  onAttackTarget,
  onSetCityProduction,
}: CommandSidebarProps) {
  const playerUnits = state.units.filter((u) => u.owner === state.playerFaction);
  const playerCities = state.cities.filter((c) => c.owner === state.playerFaction);
  const activeCity = selectedCity ?? playerCities[0] ?? null;

  const isPlayerUnit = selectedUnit && selectedUnit.owner === state.playerFaction;
  const foundCheck = isPlayerUnit ? canFoundCityAt(state, selectedUnit.id) : null;
  const farmCheck = isPlayerUnit ? canImproveTile(state, selectedUnit.id, 'farm') : null;
  const mineCheck = isPlayerUnit ? canImproveTile(state, selectedUnit.id, 'mine') : null;

  const tileYields =
    selectedTile && selectedTile.visibility !== 'unexplored'
      ? computeTileYields(selectedTile, state.unlockedTechs)
      : null;

  return (
    <aside className="flex h-full w-full flex-col overflow-y-auto border-l border-[var(--civ-border)] bg-[var(--civ-surface)] text-[var(--civ-text)] lg:w-92 lg:shrink-0">
      {statusBanner && (
        <div className="border-b border-[#d4af37]/40 bg-[#1e3a5f]/15 px-3 py-2 text-xs font-medium text-[var(--civ-text)]">
          {statusBanner}
        </div>
      )}

      {/* Quick Roster: Player Units & Cities */}
      <div className="border-b border-[var(--civ-border)] bg-[var(--civ-surface-subtle)] px-3 py-2.5">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[11px] font-bold tracking-wider text-[var(--civ-text-soft)] uppercase">
            Aurelia Forces ({playerUnits.length})
          </span>
          <span className="text-[11px] font-semibold text-[var(--civ-text-soft)]">
            Cities: {playerCities.length}
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {playerUnits.map((u) => {
            const active = selectedUnit?.id === u.id;
            return (
              <button
                key={u.id}
                type="button"
                onClick={() => onSelectUnit(u)}
                className={`rounded-md border px-2 py-1 text-[11px] font-semibold transition ${
                  active
                    ? 'border-[#d4af37] bg-[#1e3a5f] text-[#f7e7ae]'
                    : 'border-[var(--civ-border-strong)] bg-[var(--civ-surface)] text-[var(--civ-text)] hover:border-[#d4af37]'
                }`}
              >
                {UNIT_SPECS[u.type].name}{' '}
                <span className={u.movesLeft > 0 ? 'text-emerald-500' : 'opacity-50'}>
                  ({u.movesLeft})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Unit Command Card */}
      {selectedUnit && (
        <section className="space-y-2.5 border-b border-[var(--civ-border)] p-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-extrabold tracking-wide text-[var(--civ-text)] uppercase">
                {factionDisplayName(selectedUnit.owner)} {UNIT_SPECS[selectedUnit.type].name}
              </div>
              <div className="text-[11px] text-[var(--civ-text-soft)]">
                Hex ({selectedUnit.q}, {selectedUnit.r}) · HP {selectedUnit.hp}/{selectedUnit.maxHp} · Moves{' '}
                {selectedUnit.movesLeft}/{selectedUnit.maxMoves}
                {selectedUnit.fortified ? ' · Fortified' : ''}
              </div>
            </div>
            <span className="rounded bg-[#1e3a5f] px-2 py-0.5 text-[11px] font-bold text-[#f3d673]">
              {UNIT_SPECS[selectedUnit.type].rangedStrength > 0
                ? `Rng ${UNIT_SPECS[selectedUnit.type].rangedStrength}`
                : UNIT_SPECS[selectedUnit.type].strength > 0
                  ? `Str ${UNIT_SPECS[selectedUnit.type].strength}`
                  : 'Civilian'}
            </span>
          </div>

          {isPlayerUnit && (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {selectedUnit.type === 'settler' && (
                  <button
                    type="button"
                    data-testid="civ-found-city-btn"
                    disabled={!foundCheck?.ok}
                    title={foundCheck?.reason ?? 'Establish a new Aurelian city on this hex'}
                    onClick={() => onFoundCity(selectedUnit.id)}
                    className="civ-gold-btn inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-bold disabled:opacity-45"
                  >
                    <Building2 className="h-3.5 w-3.5" />
                    Found City
                  </button>
                )}

                {selectedUnit.type === 'worker' && (
                  <>
                    <button
                      type="button"
                      data-testid="civ-build-farm-btn"
                      disabled={!farmCheck?.ok}
                      title={farmCheck?.reason ?? 'Build a Farm (+1 Food, +2 on Wheat)'}
                      onClick={() => onImproveTile(selectedUnit.id, 'farm')}
                      className="inline-flex items-center gap-1 rounded-md border border-emerald-600/40 bg-emerald-600/15 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-600/25 disabled:opacity-40 dark:text-emerald-300"
                    >
                      <Tractor className="h-3.5 w-3.5" />
                      Build Farm
                    </button>
                    <button
                      type="button"
                      data-testid="civ-build-mine-btn"
                      disabled={!mineCheck?.ok}
                      title={mineCheck?.reason ?? 'Build a Mine (+1 Prod, +2 on Iron)'}
                      onClick={() => onImproveTile(selectedUnit.id, 'mine')}
                      className="inline-flex items-center gap-1 rounded-md border border-amber-600/40 bg-amber-600/15 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-600/25 disabled:opacity-40 dark:text-amber-300"
                    >
                      <Pickaxe className="h-3.5 w-3.5" />
                      Build Mine
                    </button>
                  </>
                )}

                {!UNIT_SPECS[selectedUnit.type].civilian && (
                  <button
                    type="button"
                    disabled={selectedUnit.movesLeft <= 0}
                    onClick={() => onFortifyUnit(selectedUnit.id)}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--civ-border-strong)] bg-[var(--civ-surface-subtle)] px-2.5 py-1.5 text-xs font-semibold text-[var(--civ-text)] hover:border-[#d4af37] disabled:opacity-40"
                  >
                    <Shield className="h-3.5 w-3.5" />
                    Fortify (+25% Def)
                  </button>
                )}
              </div>

              {selectedUnit.type === 'settler' && foundCheck && !foundCheck.ok && (
                <p className="text-[11px] text-[var(--civ-text-soft)]">
                  {foundCheck.reason}
                </p>
              )}

              {attackTargets.length > 0 && (
                <div className="space-y-1.5 rounded-lg border border-red-500/35 bg-red-500/10 p-2">
                  <div className="flex items-center gap-1 text-[11px] font-bold text-red-700 uppercase dark:text-red-300">
                    <Swords className="h-3.5 w-3.5" />
                    Enemies in Range
                  </div>
                  {attackTargets.map((target) => (
                    <button
                      key={target.key}
                      type="button"
                      onClick={() => onAttackTarget(selectedUnit.id, target)}
                      className="flex w-full items-center justify-between rounded-md border border-red-500/40 bg-[var(--civ-surface)] px-2 py-1.5 text-left text-xs hover:bg-red-500/10"
                    >
                      <span className="font-semibold">{target.targetName}</span>
                      <span className="text-[11px] text-[var(--civ-text-muted)]">
                        Deal ~{target.estimatedDamageDealt}
                        {target.estimatedDamageTaken > 0
                          ? ` / Take ~${target.estimatedDamageTaken}`
                          : ' (Ranged)'}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Selected Hex Inspector */}
      {selectedTile && (
        <section className="space-y-1.5 border-b border-[var(--civ-border)] p-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold tracking-wider text-[var(--civ-text-soft)] uppercase">
              <MapPin className="h-3.5 w-3.5 text-[#d4af37]" />
              Hex ({selectedTile.q}, {selectedTile.r})
            </span>
            <span className="text-[11px] font-semibold text-[var(--civ-text-muted)]">
              {selectedTile.visibility === 'unexplored'
                ? 'Unexplored'
                : TERRAIN_META[selectedTile.terrain].label}
            </span>
          </div>

          {tileYields ? (
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400">
                  <Wheat className="h-3 w-3" /> {tileYields.food}
                </span>
                <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400">
                  <Hammer className="h-3 w-3" /> {tileYields.production}
                </span>
                <span className="inline-flex items-center gap-0.5 text-yellow-600 dark:text-yellow-400">
                  <Coins className="h-3 w-3" /> {tileYields.gold}
                </span>
                <span className="inline-flex items-center gap-0.5 text-sky-600 dark:text-sky-400">
                  <FlaskConical className="h-3 w-3" /> {tileYields.science}
                </span>
                {selectedTile.resource && (
                  <span className="rounded bg-[#d4af37]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#9a7414] dark:text-[#f3d673]">
                    {RESOURCE_META[selectedTile.resource].label}
                  </span>
                )}
                {selectedTile.improvement && (
                  <span className="rounded bg-emerald-600/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 uppercase dark:text-emerald-300">
                    {selectedTile.improvement}
                  </span>
                )}
              </div>
              {selectedTile.owner && (
                <div className="text-[11px] text-[var(--civ-text-soft)]">
                  Territory: {factionDisplayName(selectedTile.owner)}
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-[var(--civ-text-soft)]">
              Move a Scout or Warrior nearby to lift the Fog of War.
            </p>
          )}
        </section>
      )}

      {/* City Governance & Production Queue */}
      {activeCity && (
        <section className="space-y-2.5 border-b border-[var(--civ-border)] p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Building2 className="h-4 w-4 text-[#d4af37]" />
              <h3 className="text-xs font-extrabold tracking-wide uppercase">
                {activeCity.name}
              </h3>
              <span className="rounded bg-[#1e3a5f] px-1.5 py-0.5 text-[10px] font-bold text-[#f7e7ae]">
                Pop {activeCity.population}
              </span>
            </div>
            {playerCities.length > 1 && (
              <select
                aria-label="Select Aurelia City"
                value={activeCity.id}
                onChange={(e) => {
                  const found = playerCities.find((c) => c.id === e.target.value);
                  if (found) onSelectCity(found);
                }}
                className="rounded border border-[var(--civ-border-strong)] bg-[var(--civ-surface-subtle)] px-1.5 py-0.5 text-[11px]"
              >
                {playerCities.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {(() => {
            const cYields = computeCityYields(state, activeCity);
            const curProd = PRODUCTION_MAP[activeCity.currentProduction];
            const foodGoal = cityFoodThreshold(activeCity.population);
            const prodPct = Math.min(
              100,
              Math.round((activeCity.productionProgress / curProd.cost) * 100),
            );
            return (
              <>
                <div className="grid grid-cols-4 gap-1 rounded-lg border border-[var(--civ-border)] bg-[var(--civ-surface-subtle)] p-1.5 text-center text-[11px] font-semibold">
                  <div className="text-emerald-600 dark:text-emerald-400">
                    +{cYields.food} Food
                  </div>
                  <div className="text-amber-600 dark:text-amber-400">
                    +{cYields.production} Prod
                  </div>
                  <div className="text-yellow-600 dark:text-yellow-400">
                    +{cYields.gold} Gold
                  </div>
                  <div className="text-sky-600 dark:text-sky-400">
                    +{cYields.science} Sci
                  </div>
                </div>

                <div className="space-y-1 text-[11px]">
                  <div className="flex justify-between text-[var(--civ-text-muted)]">
                    <span>
                      Producing: <strong>{curProd.name}</strong>
                    </span>
                    <span>
                      {activeCity.productionProgress}/{curProd.cost}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--civ-border)]">
                    <div
                      className="h-full bg-[#d4af37]"
                      style={{ width: `${prodPct}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] text-[var(--civ-text-soft)]">
                    <span>
                      Growth: {activeCity.foodStored}/{foodGoal} Food
                    </span>
                    <span>
                      Built:{' '}
                      {activeCity.buildings.length > 0
                        ? activeCity.buildings.map((b) => PRODUCTION_MAP[b].name).join(', ')
                        : 'None'}
                    </span>
                  </div>
                </div>

                {activeCity.owner === state.playerFaction && (
                  <div className="space-y-1">
                    <div className="text-[10px] font-bold tracking-wider text-[var(--civ-text-soft)] uppercase">
                      Production Queue
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {PRODUCTION_CATALOG.map((item) => {
                        const available = isProductionAvailable(state, activeCity, item.id);
                        const isSelected = activeCity.currentProduction === item.id;
                        const alreadyBuilt =
                          item.buildingId && activeCity.buildings.includes(item.buildingId);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            disabled={!available}
                            onClick={() => onSetCityProduction(activeCity.id, item.id)}
                            title={
                              alreadyBuilt
                                ? `${item.name} is already constructed in ${activeCity.name}`
                                : item.requiresTech &&
                                    !state.unlockedTechs.includes(item.requiresTech)
                                  ? `Requires ${TECH_MAP[item.requiresTech].name}`
                                  : item.summary
                            }
                            className={`rounded-md border px-2 py-1 text-left text-[11px] transition ${
                              isSelected
                                ? 'border-[#d4af37] bg-[#1e3a5f] text-[#f7e7ae]'
                                : 'border-[var(--civ-border)] bg-[var(--civ-surface-subtle)] text-[var(--civ-text)] hover:border-[#d4af37]'
                            } disabled:opacity-40`}
                          >
                            <div className="flex items-center justify-between font-semibold">
                              <span>{item.name}</span>
                              <span className="text-[10px] opacity-80">{item.cost}⚒</span>
                            </div>
                            <div className="truncate text-[10px] opacity-75">
                              {alreadyBuilt
                                ? 'Built'
                                : item.requiresTech &&
                                    !state.unlockedTechs.includes(item.requiresTech)
                                  ? `Needs ${TECH_MAP[item.requiresTech].name}`
                                  : item.summary}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            );
          })()}
        </section>
      )}

      {/* Imperial Chronicle Feed */}
      <section className="flex-1 space-y-2 p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[var(--civ-text-soft)] uppercase">
            <ScrollText className="h-3.5 w-3.5 text-[#d4af37]" />
            <span>Imperial Chronicle</span>
          </div>
          <span className="text-[11px] text-[var(--civ-text-soft)]">
            {state.chronicle.length} entries
          </span>
        </div>
        <div className="space-y-1.5">
          {state.chronicle.slice(0, 12).map((entry) => (
            <div
              key={entry.id}
              className="rounded-lg border border-[var(--civ-border)] bg-[var(--civ-surface-subtle)] p-2 text-xs"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-bold text-[var(--civ-text)]">{entry.title}</span>
                <span className="rounded bg-[#1e3a5f]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#1e3a5f] dark:bg-[#d4af37]/15 dark:text-[#f3d673]">
                  T{entry.turn}
                </span>
              </div>
              <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--civ-text-muted)]">
                {entry.detail}
              </p>
            </div>
          ))}
        </div>
      </section>
    </aside>
  );
}
