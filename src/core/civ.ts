export type TerrainType =
  | 'grassland'
  | 'plains'
  | 'forest'
  | 'hills'
  | 'mountain'
  | 'ocean'
  | 'desert';

export type ResourceType = 'wheat' | 'iron' | 'gold' | 'horses';

export type ImprovementType = 'farm' | 'mine';

export type VisibilityState = 'unexplored' | 'explored' | 'visible';

export type FactionId = 'aurelia' | 'valoria' | 'barbarians';

export type UnitType = 'warrior' | 'scout' | 'archer' | 'settler' | 'worker';

export type TechId =
  | 'agriculture'
  | 'pottery'
  | 'mining'
  | 'archery'
  | 'writing'
  | 'bronze_working'
  | 'calendar'
  | 'iron_working'
  | 'philosophy'
  | 'mathematics'
  | 'currency'
  | 'engineering';

export type BuildingId = 'granary' | 'library' | 'barracks';

export type ProductionItemId =
  | BuildingId
  | 'warrior'
  | 'scout'
  | 'archer'
  | 'settler'
  | 'worker';

export type ScenarioId = 'continent_dawn' | 'archipelago_trade' | 'borderlands_skirmish';

export type ChronicleCategory =
  | 'founding'
  | 'research'
  | 'combat'
  | 'production'
  | 'improvement'
  | 'decree'
  | 'rival';

export interface AxialCoord {
  readonly q: number;
  readonly r: number;
}

export interface Yields {
  readonly food: number;
  readonly production: number;
  readonly gold: number;
  readonly science: number;
}

export interface HexTile {
  readonly key: string;
  readonly q: number;
  readonly r: number;
  readonly terrain: TerrainType;
  readonly resource?: ResourceType;
  readonly improvement?: ImprovementType;
  readonly owner: FactionId | null;
  readonly visibility: VisibilityState;
}

export interface CivUnit {
  readonly id: string;
  readonly type: UnitType;
  readonly owner: FactionId;
  readonly q: number;
  readonly r: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly movesLeft: number;
  readonly maxMoves: number;
  readonly fortified: boolean;
  readonly hasAttacked: boolean;
}

export interface CivCity {
  readonly id: string;
  readonly name: string;
  readonly owner: FactionId;
  readonly q: number;
  readonly r: number;
  readonly isCapital: boolean;
  readonly population: number;
  readonly foodStored: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly defense: number;
  readonly buildings: readonly BuildingId[];
  readonly currentProduction: ProductionItemId;
  readonly productionProgress: number;
}

export interface ChronicleEntry {
  readonly id: string;
  readonly turn: number;
  readonly category: ChronicleCategory;
  readonly title: string;
  readonly detail: string;
}

export interface TechNode {
  readonly id: TechId;
  readonly name: string;
  readonly tier: number;
  readonly cost: number;
  readonly prereqs: readonly TechId[];
  readonly unlocks: readonly string[];
  readonly summary: string;
}

export interface UnitSpec {
  readonly type: UnitType;
  readonly name: string;
  readonly maxMoves: number;
  readonly strength: number;
  readonly rangedStrength: number;
  readonly range: number;
  readonly vision: number;
  readonly cost: number;
  readonly civilian: boolean;
  readonly ignoresTerrainCost?: boolean;
  readonly requiresTech?: TechId;
}

export interface ProductionItemSpec {
  readonly id: ProductionItemId;
  readonly name: string;
  readonly kind: 'building' | 'unit';
  readonly cost: number;
  readonly requiresTech?: TechId;
  readonly unitType?: UnitType;
  readonly buildingId?: BuildingId;
  readonly summary: string;
}

export interface CampaignState {
  readonly version: 1;
  readonly scenarioId: ScenarioId;
  readonly scenarioName: string;
  readonly turn: number;
  readonly year: number;
  readonly playerFaction: 'aurelia';
  readonly gold: number;
  readonly unlockedTechs: readonly TechId[];
  readonly activeTechId: TechId | null;
  readonly techProgress: Readonly<Partial<Record<TechId, number>>>;
  readonly rivalUnlockedTechs: readonly TechId[];
  readonly tiles: readonly HexTile[];
  readonly cities: readonly CivCity[];
  readonly units: readonly CivUnit[];
  readonly chronicle: readonly ChronicleEntry[];
  readonly nextEntitySeq: number;
}

export interface ReachableHex {
  readonly key: string;
  readonly q: number;
  readonly r: number;
  readonly cost: number;
}

export interface CombatTarget {
  readonly key: string;
  readonly q: number;
  readonly r: number;
  readonly kind: 'unit' | 'city';
  readonly targetId: string;
  readonly targetName: string;
  readonly owner: FactionId;
  readonly estimatedDamageDealt: number;
  readonly estimatedDamageTaken: number;
}

export interface CombatResolution {
  readonly state: CampaignState;
  readonly damageDealt: number;
  readonly damageTaken: number;
  readonly targetDefeated: boolean;
  readonly attackerDefeated: boolean;
  readonly cityCaptured: boolean;
  readonly summary: string;
}

export interface CouncilDirective {
  readonly councilSummary: string;
  readonly recommendedTechId: TechId;
  readonly recommendedProduction: ProductionItemId;
  readonly tacticalSteps: readonly string[];
  readonly chronicleDecree: string;
}

export interface CouncilEnactmentResult {
  readonly state: CampaignState;
  readonly appliedTechId: TechId | null;
  readonly appliedProduction: ProductionItemId | null;
  readonly targetCityName: string | null;
  readonly decreeEntry: ChronicleEntry;
}

export const HEX_DIRECTIONS: readonly AxialCoord[] = Object.freeze([
  { q: 1, r: 0 },
  { q: 1, r: -1 },
  { q: 0, r: -1 },
  { q: -1, r: 0 },
  { q: -1, r: 1 },
  { q: 0, r: 1 },
]);

export const TERRAIN_META: Readonly<
  Record<
    TerrainType,
    {
      readonly label: string;
      readonly yields: Yields;
      readonly moveCost: number;
      readonly passable: boolean;
      readonly defenseBonus: number;
    }
  >
> = Object.freeze({
  grassland: {
    label: 'Grassland',
    yields: { food: 2, production: 0, gold: 0, science: 0 },
    moveCost: 1,
    passable: true,
    defenseBonus: 0,
  },
  plains: {
    label: 'Plains',
    yields: { food: 1, production: 1, gold: 0, science: 0 },
    moveCost: 1,
    passable: true,
    defenseBonus: 0,
  },
  forest: {
    label: 'Forest',
    yields: { food: 1, production: 2, gold: 0, science: 0 },
    moveCost: 2,
    passable: true,
    defenseBonus: 0.25,
  },
  hills: {
    label: 'Hills',
    yields: { food: 0, production: 2, gold: 0, science: 0 },
    moveCost: 2,
    passable: true,
    defenseBonus: 0.25,
  },
  desert: {
    label: 'Desert',
    yields: { food: 0, production: 0, gold: 1, science: 0 },
    moveCost: 1,
    passable: true,
    defenseBonus: 0,
  },
  mountain: {
    label: 'Mountain',
    yields: { food: 0, production: 0, gold: 0, science: 1 },
    moveCost: 99,
    passable: false,
    defenseBonus: 0.5,
  },
  ocean: {
    label: 'Ocean',
    yields: { food: 1, production: 0, gold: 1, science: 0 },
    moveCost: 99,
    passable: false,
    defenseBonus: 0,
  },
});

export const RESOURCE_META: Readonly<
  Record<
    ResourceType,
    {
      readonly label: string;
      readonly bonus: Yields;
      readonly preferredImprovement?: ImprovementType;
    }
  >
> = Object.freeze({
  wheat: {
    label: 'Wheat',
    bonus: { food: 1, production: 0, gold: 0, science: 0 },
    preferredImprovement: 'farm',
  },
  iron: {
    label: 'Iron',
    bonus: { food: 0, production: 1, gold: 0, science: 0 },
    preferredImprovement: 'mine',
  },
  gold: {
    label: 'Gold',
    bonus: { food: 0, production: 0, gold: 2, science: 0 },
    preferredImprovement: 'mine',
  },
  horses: {
    label: 'Horses',
    bonus: { food: 0, production: 1, gold: 1, science: 0 },
  },
});

export const UNIT_SPECS: Readonly<Record<UnitType, UnitSpec>> = Object.freeze({
  warrior: {
    type: 'warrior',
    name: 'Warrior',
    maxMoves: 2,
    strength: 10,
    rangedStrength: 0,
    range: 1,
    vision: 2,
    cost: 40,
    civilian: false,
  },
  scout: {
    type: 'scout',
    name: 'Scout',
    maxMoves: 3,
    strength: 6,
    rangedStrength: 0,
    range: 1,
    vision: 3,
    cost: 25,
    civilian: false,
    ignoresTerrainCost: true,
  },
  archer: {
    type: 'archer',
    name: 'Archer',
    maxMoves: 2,
    strength: 6,
    rangedStrength: 11,
    range: 2,
    vision: 2,
    cost: 45,
    civilian: false,
    requiresTech: 'archery',
  },
  settler: {
    type: 'settler',
    name: 'Settler',
    maxMoves: 2,
    strength: 0,
    rangedStrength: 0,
    range: 0,
    vision: 2,
    cost: 65,
    civilian: true,
  },
  worker: {
    type: 'worker',
    name: 'Worker',
    maxMoves: 2,
    strength: 0,
    rangedStrength: 0,
    range: 0,
    vision: 2,
    cost: 45,
    civilian: true,
  },
});

export const TECH_TREE: readonly TechNode[] = Object.freeze([
  {
    id: 'agriculture',
    name: 'Agriculture',
    tier: 0,
    cost: 20,
    prereqs: [],
    unlocks: ['Farm improvement'],
    summary: 'Enables Workers to build Farms (+1 Food, +2 on Wheat).',
  },
  {
    id: 'pottery',
    name: 'Pottery',
    tier: 1,
    cost: 35,
    prereqs: ['agriculture'],
    unlocks: ['Granary'],
    summary: 'Unlocks Granary (+2 Food per turn) to accelerate city growth.',
  },
  {
    id: 'mining',
    name: 'Mining',
    tier: 1,
    cost: 35,
    prereqs: ['agriculture'],
    unlocks: ['Mine improvement'],
    summary: 'Allows Workers to construct Mines on Hills, Iron, and Gold.',
  },
  {
    id: 'archery',
    name: 'Archery',
    tier: 1,
    cost: 35,
    prereqs: ['agriculture'],
    unlocks: ['Archer'],
    summary: 'Trains Archer companies able to bombard enemies from 2 hexes away.',
  },
  {
    id: 'writing',
    name: 'Writing',
    tier: 2,
    cost: 55,
    prereqs: ['pottery'],
    unlocks: ['Library'],
    summary: 'Unlocks Library (+3 Science per turn) for early tech leadership.',
  },
  {
    id: 'bronze_working',
    name: 'Bronze Working',
    tier: 2,
    cost: 55,
    prereqs: ['mining'],
    unlocks: ['Barracks', 'Iron +1 Prod'],
    summary: 'Unlocks Barracks (+1 Prod, +2 combat strength) and boosts Iron yields.',
  },
  {
    id: 'calendar',
    name: 'Calendar',
    tier: 2,
    cost: 55,
    prereqs: ['pottery'],
    unlocks: ['+2 Gold, +1 Food'],
    summary: 'Seasonal almanacs grant +2 Gold and +1 Food across the capital.',
  },
  {
    id: 'iron_working',
    name: 'Iron Working',
    tier: 3,
    cost: 85,
    prereqs: ['bronze_working'],
    unlocks: ['Warrior +4 Str'],
    summary: 'Forges iron blades granting +4 Combat Strength to Warriors.',
  },
  {
    id: 'philosophy',
    name: 'Philosophy',
    tier: 3,
    cost: 85,
    prereqs: ['writing', 'calendar'],
    unlocks: ['+25% Science'],
    summary: 'Imperial academies boost total empire Science output by 25%.',
  },
  {
    id: 'mathematics',
    name: 'Mathematics',
    tier: 3,
    cost: 85,
    prereqs: ['archery', 'writing'],
    unlocks: ['Archer +3 Ranged'],
    summary: 'Ballistics & geometry grant +3 Ranged Strength to Archers.',
  },
  {
    id: 'currency',
    name: 'Currency',
    tier: 4,
    cost: 115,
    prereqs: ['calendar', 'mathematics'],
    unlocks: ['+4 Gold & +25% Gold'],
    summary: 'Imperial coinage adds +4 Gold per turn and increases treasury yield by 25%.',
  },
  {
    id: 'engineering',
    name: 'Engineering',
    tier: 4,
    cost: 115,
    prereqs: ['iron_working', 'mathematics'],
    unlocks: ['+2 Prod/City & Walls'],
    summary: 'Fortifies every city (+4 Defense) and adds +2 Production per city.',
  },
]);

export const TECH_MAP: Readonly<Record<TechId, TechNode>> = Object.freeze(
  TECH_TREE.reduce(
    (acc, node) => {
      acc[node.id] = node;
      return acc;
    },
    {} as Record<TechId, TechNode>,
  ),
);

export const PRODUCTION_CATALOG: readonly ProductionItemSpec[] = Object.freeze([
  {
    id: 'granary',
    name: 'Granary',
    kind: 'building',
    cost: 45,
    requiresTech: 'pottery',
    buildingId: 'granary',
    summary: '+2 Food per turn',
  },
  {
    id: 'library',
    name: 'Library',
    kind: 'building',
    cost: 55,
    requiresTech: 'writing',
    buildingId: 'library',
    summary: '+3 Science per turn',
  },
  {
    id: 'barracks',
    name: 'Barracks',
    kind: 'building',
    cost: 50,
    requiresTech: 'bronze_working',
    buildingId: 'barracks',
    summary: '+1 Prod & +2 unit strength',
  },
  {
    id: 'warrior',
    name: 'Warrior',
    kind: 'unit',
    cost: 40,
    unitType: 'warrior',
    summary: '10 Str · 2 Move melee infantry',
  },
  {
    id: 'archer',
    name: 'Archer',
    kind: 'unit',
    cost: 45,
    requiresTech: 'archery',
    unitType: 'archer',
    summary: '11 Ranged · Range 2 bombardment',
  },
  {
    id: 'settler',
    name: 'Settler',
    kind: 'unit',
    cost: 65,
    unitType: 'settler',
    summary: 'Founds a new Imperial city',
  },
  {
    id: 'scout',
    name: 'Scout',
    kind: 'unit',
    cost: 25,
    unitType: 'scout',
    summary: '3 Move · 3 Vision · ignores rough terrain',
  },
  {
    id: 'worker',
    name: 'Worker',
    kind: 'unit',
    cost: 45,
    unitType: 'worker',
    summary: 'Constructs Farms and Mines on tiles',
  },
]);

export const PRODUCTION_MAP: Readonly<Record<ProductionItemId, ProductionItemSpec>> =
  Object.freeze(
    PRODUCTION_CATALOG.reduce(
      (acc, item) => {
        acc[item.id] = item;
        return acc;
      },
      {} as Record<ProductionItemId, ProductionItemSpec>,
    ),
  );

export const AURELIA_CITY_NAMES: readonly string[] = Object.freeze([
  'Aurelia Prime',
  'Solis Haven',
  'Cobalt Keep',
  'Vespera Bay',
  'Ironcrest',
  'Lumina Watch',
  'Gilded Reach',
  'Astral Spire',
]);

export const VALORIA_CITY_NAMES: readonly string[] = Object.freeze([
  'Valoria Hold',
  'Crimson Spire',
  'Redmarch',
  'Ashen Gate',
  'Duskford',
]);

export function hexKey(q: number, r: number): string {
  return `${q},${r}`;
}

export function hexDistance(a: AxialCoord, b: AxialCoord): number {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  return (Math.abs(dq) + Math.abs(dq + dr) + Math.abs(dr)) / 2;
}

export function hexNeighbors(coord: AxialCoord): AxialCoord[] {
  return HEX_DIRECTIONS.map((d) => ({ q: coord.q + d.q, r: coord.r + d.r }));
}

export function hexesWithinRadius(center: AxialCoord, radius: number): AxialCoord[] {
  const results: AxialCoord[] = [];
  for (let dq = -radius; dq <= radius; dq += 1) {
    const rMin = Math.max(-radius, -dq - radius);
    const rMax = Math.min(radius, -dq + radius);
    for (let dr = rMin; dr <= rMax; dr += 1) {
      results.push({ q: center.q + dq, r: center.r + dr });
    }
  }
  return results;
}

export function axialToPixel(q: number, r: number, size: number): { x: number; y: number } {
  return {
    x: size * Math.sqrt(3) * (q + r / 2),
    y: size * 1.5 * r,
  };
}

export function hexVertices(cx: number, cy: number, size: number): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i < 6; i += 1) {
    const angleRad = ((60 * i - 30) * Math.PI) / 180;
    pts.push({
      x: cx + size * Math.cos(angleRad),
      y: cy + size * Math.sin(angleRad),
    });
  }
  return pts;
}

export function hexPolygonPoints(cx: number, cy: number, size: number): string {
  return hexVertices(cx, cy, size)
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ');
}

export function buildTileLookup(tiles: readonly HexTile[]): Map<string, HexTile> {
  const map = new Map<string, HexTile>();
  for (const t of tiles) {
    map.set(t.key, t);
  }
  return map;
}

export function computeTileYields(
  tile: HexTile,
  unlockedTechs: readonly TechId[],
): Yields {
  const base = TERRAIN_META[tile.terrain].yields;
  let food = base.food;
  let production = base.production;
  let gold = base.gold;
  let science = base.science;

  if (tile.resource) {
    const bonus = RESOURCE_META[tile.resource].bonus;
    food += bonus.food;
    production += bonus.production;
    gold += bonus.gold;
    science += bonus.science;
    if (tile.resource === 'iron' && unlockedTechs.includes('bronze_working')) {
      production += 1;
    }
  }

  if (tile.improvement === 'farm') {
    food += tile.resource === 'wheat' ? 2 : 1;
  } else if (tile.improvement === 'mine') {
    production += tile.resource === 'iron' ? 2 : 1;
    if (tile.resource === 'gold') {
      gold += 1;
    }
  }

  return { food, production, gold, science };
}

export function getCityWorkedTiles(
  state: CampaignState,
  city: CivCity,
): HexTile[] {
  const ownedNearby = state.tiles.filter(
    (t) =>
      t.owner === city.owner &&
      hexDistance(t, city) <= 2 &&
      (t.q !== city.q || t.r !== city.r) &&
      t.terrain !== 'mountain',
  );
  const techs =
    city.owner === state.playerFaction ? state.unlockedTechs : state.rivalUnlockedTechs;
  ownedNearby.sort((a, b) => {
    const ya = computeTileYields(a, techs);
    const yb = computeTileYields(b, techs);
    const scoreA = ya.food * 1.4 + ya.production * 1.3 + ya.gold + ya.science * 1.5;
    const scoreB = yb.food * 1.4 + yb.production * 1.3 + yb.gold + yb.science * 1.5;
    return scoreB - scoreA;
  });
  return ownedNearby.slice(0, Math.max(1, city.population));
}

export function computeCityYields(state: CampaignState, city: CivCity): Yields {
  const techs =
    city.owner === state.playerFaction ? state.unlockedTechs : state.rivalUnlockedTechs;
  const centerTile = state.tiles.find((t) => t.q === city.q && t.r === city.r);
  const centerYield = centerTile
    ? computeTileYields(centerTile, techs)
    : { food: 2, production: 1, gold: 0, science: 0 };

  let food = Math.max(2, centerYield.food);
  let production = Math.max(1, centerYield.production) + (city.isCapital ? 2 : 1);
  let gold = centerYield.gold + (city.isCapital ? 2 : 1);
  let science = centerYield.science + (city.isCapital ? 3 : 1) + city.population;

  const worked = getCityWorkedTiles(state, city);
  for (const tile of worked) {
    const y = computeTileYields(tile, techs);
    food += y.food;
    production += y.production;
    gold += y.gold;
    science += y.science;
  }

  if (city.buildings.includes('granary')) food += 2;
  if (city.buildings.includes('library')) science += 3;
  if (city.buildings.includes('barracks')) production += 1;

  if (city.isCapital && techs.includes('calendar')) {
    gold += 2;
    food += 1;
  }
  if (techs.includes('engineering')) {
    production += 2;
  }

  // Net food after citizens consume 1 food per pop beyond pop 1 (keeps early cities growing crisply)
  const upkeep = Math.max(0, city.population - 1);
  food = Math.max(1, food - upkeep);

  return { food, production, gold, science };
}

export function computeEmpireYields(
  state: CampaignState,
  faction: FactionId = state.playerFaction,
): Yields {
  const factionCities = state.cities.filter((c) => c.owner === faction);
  let food = 0;
  let production = 0;
  let gold = 0;
  let science = 0;

  for (const city of factionCities) {
    const y = computeCityYields(state, city);
    food += y.food;
    production += y.production;
    gold += y.gold;
    science += y.science;
  }

  const techs =
    faction === state.playerFaction ? state.unlockedTechs : state.rivalUnlockedTechs;
  if (techs.includes('philosophy')) {
    science = Math.ceil(science * 1.25);
  }
  if (techs.includes('currency')) {
    gold = Math.ceil((gold + 4) * 1.25);
  }

  return { food, production, gold, science };
}

export function cityFoodThreshold(population: number): number {
  return 12 + population * 8;
}

export function isTechResearchable(
  state: CampaignState,
  techId: TechId,
): boolean {
  if (state.unlockedTechs.includes(techId)) return false;
  const node = TECH_MAP[techId];
  return node.prereqs.every((pre) => state.unlockedTechs.includes(pre));
}

export function getResearchableTechs(state: CampaignState): TechNode[] {
  return TECH_TREE.filter((node) => isTechResearchable(state, node.id));
}

export function findNextPrerequisiteForTech(
  unlocked: readonly TechId[],
  targetTechId: TechId,
): TechId | null {
  if (unlocked.includes(targetTechId)) return null;
  const node = TECH_MAP[targetTechId];
  for (const pre of node.prereqs) {
    if (!unlocked.includes(pre)) {
      const deeper = findNextPrerequisiteForTech(unlocked, pre);
      return deeper ?? pre;
    }
  }
  return targetTechId;
}

export function isProductionAvailable(
  state: CampaignState,
  city: CivCity,
  itemId: ProductionItemId,
): boolean {
  const spec = PRODUCTION_MAP[itemId];
  const techs =
    city.owner === state.playerFaction ? state.unlockedTechs : state.rivalUnlockedTechs;
  if (spec.requiresTech && !techs.includes(spec.requiresTech)) {
    return false;
  }
  if (spec.kind === 'building' && spec.buildingId && city.buildings.includes(spec.buildingId)) {
    return false;
  }
  return true;
}

export function recomputeVisibility(state: CampaignState): CampaignState {
  const visibleKeys = new Set<string>();

  for (const city of state.cities) {
    if (city.owner !== state.playerFaction) continue;
    for (const coord of hexesWithinRadius(city, 2)) {
      visibleKeys.add(hexKey(coord.q, coord.r));
    }
  }

  for (const unit of state.units) {
    if (unit.owner !== state.playerFaction) continue;
    const vision = UNIT_SPECS[unit.type].vision;
    for (const coord of hexesWithinRadius(unit, vision)) {
      visibleKeys.add(hexKey(coord.q, coord.r));
    }
  }

  const tiles = state.tiles.map((tile): HexTile => {
    if (visibleKeys.has(tile.key)) {
      return tile.visibility === 'visible' ? tile : { ...tile, visibility: 'visible' };
    }
    if (tile.visibility === 'visible') {
      return { ...tile, visibility: 'explored' };
    }
    return tile;
  });

  return { ...state, tiles };
}

export function getReachableHexes(
  state: CampaignState,
  unitId: string,
): Map<string, ReachableHex> {
  const unit = state.units.find((u) => u.id === unitId);
  const reachable = new Map<string, ReachableHex>();
  if (!unit || unit.movesLeft <= 0) return reachable;

  const tileMap = buildTileLookup(state.tiles);
  const spec = UNIT_SPECS[unit.type];
  const startKey = hexKey(unit.q, unit.r);
  const bestCost = new Map<string, number>([[startKey, 0]]);
  const queue: { q: number; r: number; cost: number }[] = [
    { q: unit.q, r: unit.r, cost: 0 },
  ];

  while (queue.length > 0) {
    queue.sort((a, b) => a.cost - b.cost);
    const current = queue.shift()!;
    const currentKey = hexKey(current.q, current.r);
    if (current.cost > (bestCost.get(currentKey) ?? Infinity)) continue;

    for (const neighbor of hexNeighbors(current)) {
      const nKey = hexKey(neighbor.q, neighbor.r);
      const tile = tileMap.get(nKey);
      if (!tile) continue;
      const meta = TERRAIN_META[tile.terrain];
      if (!meta.passable) continue;

      const occupyingUnit = state.units.find((u) => u.q === neighbor.q && u.r === neighbor.r);
      if (occupyingUnit) continue;

      const occupyingCity = state.cities.find(
        (c) => c.q === neighbor.q && c.r === neighbor.r && c.owner !== unit.owner,
      );
      if (occupyingCity) continue;

      const stepCost = spec.ignoresTerrainCost ? 1 : meta.moveCost;
      const nextCost = current.cost + stepCost;
      if (nextCost > unit.movesLeft) continue;

      const prior = bestCost.get(nKey);
      if (prior === undefined || nextCost < prior) {
        bestCost.set(nKey, nextCost);
        reachable.set(nKey, { key: nKey, q: neighbor.q, r: neighbor.r, cost: nextCost });
        queue.push({ q: neighbor.q, r: neighbor.r, cost: nextCost });
      }
    }
  }

  return reachable;
}

function effectiveAttackStrength(state: CampaignState, unit: CivUnit): number {
  const spec = UNIT_SPECS[unit.type];
  const techs =
    unit.owner === state.playerFaction ? state.unlockedTechs : state.rivalUnlockedTechs;
  const hasBarracks = state.cities.some(
    (c) => c.owner === unit.owner && c.buildings.includes('barracks'),
  );
  let base = spec.rangedStrength > 0 ? spec.rangedStrength : spec.strength;
  if (unit.type === 'warrior' && techs.includes('iron_working')) base += 4;
  if (unit.type === 'archer' && techs.includes('mathematics')) base += 3;
  if (hasBarracks) base += 2;
  const healthFactor = 0.6 + 0.4 * (unit.hp / unit.maxHp);
  return base * healthFactor;
}

function effectiveDefenseStrength(
  state: CampaignState,
  target: { kind: 'unit'; unit: CivUnit } | { kind: 'city'; city: CivCity },
  tile: HexTile | undefined,
): number {
  if (target.kind === 'city') {
    const techs =
      target.city.owner === state.playerFaction
        ? state.unlockedTechs
        : state.rivalUnlockedTechs;
    const walls = techs.includes('engineering') ? 4 : 0;
    return target.city.defense + target.city.population + walls;
  }

  const unit = target.unit;
  const spec = UNIT_SPECS[unit.type];
  if (spec.civilian) return 2;
  const techs =
    unit.owner === state.playerFaction ? state.unlockedTechs : state.rivalUnlockedTechs;
  let base = spec.strength;
  if (unit.type === 'warrior' && techs.includes('iron_working')) base += 4;
  const terrainMod = tile ? TERRAIN_META[tile.terrain].defenseBonus : 0;
  const fortifyMod = unit.fortified ? 0.25 : 0;
  const healthFactor = 0.6 + 0.4 * (unit.hp / unit.maxHp);
  return base * (1 + terrainMod + fortifyMod) * healthFactor;
}

export function estimateCombatDamage(
  atkStrength: number,
  defStrength: number,
  isRanged: boolean,
): { dealt: number; taken: number } {
  const ratio = atkStrength / Math.max(1, defStrength);
  const dealt = Math.round(Math.min(80, Math.max(14, 30 * Math.pow(ratio, 0.85))));
  const taken = isRanged
    ? 0
    : Math.round(Math.min(55, Math.max(8, 22 * Math.pow(1 / Math.max(0.25, ratio), 0.85))));
  return { dealt, taken };
}

export function getAttackableTargets(
  state: CampaignState,
  unitId: string,
): CombatTarget[] {
  const unit = state.units.find((u) => u.id === unitId);
  if (!unit || unit.movesLeft <= 0 || unit.hasAttacked) return [];
  const spec = UNIT_SPECS[unit.type];
  if (spec.civilian) return [];

  const tileMap = buildTileLookup(state.tiles);
  const atkStr = effectiveAttackStrength(state, unit);
  const isRanged = spec.rangedStrength > 0;
  const targets: CombatTarget[] = [];

  for (const other of state.units) {
    if (other.owner === unit.owner) continue;
    const dist = hexDistance(unit, other);
    if (dist < 1 || dist > spec.range) continue;
    const tKey = hexKey(other.q, other.r);
    const tile = tileMap.get(tKey);
    if (unit.owner === state.playerFaction && tile?.visibility === 'unexplored') continue;
    const defStr = effectiveDefenseStrength(state, { kind: 'unit', unit: other }, tile);
    const { dealt, taken } = estimateCombatDamage(atkStr, defStr, isRanged);
    targets.push({
      key: tKey,
      q: other.q,
      r: other.r,
      kind: 'unit',
      targetId: other.id,
      targetName: `${factionDisplayName(other.owner)} ${UNIT_SPECS[other.type].name}`,
      owner: other.owner,
      estimatedDamageDealt: dealt,
      estimatedDamageTaken: taken,
    });
  }

  for (const city of state.cities) {
    if (city.owner === unit.owner) continue;
    const dist = hexDistance(unit, city);
    if (dist < 1 || dist > spec.range) continue;
    const tKey = hexKey(city.q, city.r);
    // Avoid duplicating a hex if an enemy unit already stands inside the city
    if (targets.some((t) => t.key === tKey)) continue;
    const tile = tileMap.get(tKey);
    if (unit.owner === state.playerFaction && tile?.visibility === 'unexplored') continue;
    const defStr = effectiveDefenseStrength(state, { kind: 'city', city }, tile);
    const { dealt, taken } = estimateCombatDamage(atkStr, defStr, isRanged);
    targets.push({
      key: tKey,
      q: city.q,
      r: city.r,
      kind: 'city',
      targetId: city.id,
      targetName: city.name,
      owner: city.owner,
      estimatedDamageDealt: dealt,
      estimatedDamageTaken: taken,
    });
  }

  return targets;
}

export function factionDisplayName(faction: FactionId): string {
  if (faction === 'aurelia') return 'Aurelia';
  if (faction === 'valoria') return 'Valoria';
  return 'Barbarian';
}

function appendChronicle(
  state: CampaignState,
  category: ChronicleCategory,
  title: string,
  detail: string,
): { state: CampaignState; entry: ChronicleEntry } {
  const entry: ChronicleEntry = {
    id: `chr-${state.nextEntitySeq}`,
    turn: state.turn,
    category,
    title,
    detail,
  };
  return {
    entry,
    state: {
      ...state,
      nextEntitySeq: state.nextEntitySeq + 1,
      chronicle: [entry, ...state.chronicle],
    },
  };
}

export function moveUnit(
  state: CampaignState,
  unitId: string,
  dest: AxialCoord,
): CampaignState {
  const reachable = getReachableHexes(state, unitId);
  const moveTarget = reachable.get(hexKey(dest.q, dest.r));
  if (!moveTarget) return state;

  const units = state.units.map((u) =>
    u.id === unitId
      ? {
          ...u,
          q: dest.q,
          r: dest.r,
          movesLeft: Math.max(0, u.movesLeft - moveTarget.cost),
          fortified: false,
        }
      : u,
  );

  return recomputeVisibility({ ...state, units });
}

export function fortifyUnit(state: CampaignState, unitId: string): CampaignState {
  const units = state.units.map((u) =>
    u.id === unitId && u.movesLeft > 0
      ? { ...u, fortified: true, movesLeft: 0 }
      : u,
  );
  return { ...state, units };
}

export function canFoundCityAt(
  state: CampaignState,
  unitId: string,
): { ok: boolean; reason?: string } {
  const unit = state.units.find((u) => u.id === unitId);
  if (!unit || unit.type !== 'settler') {
    return { ok: false, reason: 'Only a Settler can found a new city.' };
  }
  const tile = state.tiles.find((t) => t.q === unit.q && t.r === unit.r);
  if (!tile || !TERRAIN_META[tile.terrain].passable) {
    return { ok: false, reason: 'Cannot found a city on impassable terrain.' };
  }
  const tooClose = state.cities.some((c) => hexDistance(c, unit) < 2);
  if (tooClose) {
    return { ok: false, reason: 'Too close to an existing city (minimum distance 2 hexes).' };
  }
  return { ok: true };
}

export function foundCity(
  state: CampaignState,
  unitId: string,
  customName?: string,
): CampaignState {
  const check = canFoundCityAt(state, unitId);
  if (!check.ok) return state;

  const settler = state.units.find((u) => u.id === unitId)!;
  const usedNames = new Set(state.cities.map((c) => c.name));
  const pool = settler.owner === 'aurelia' ? AURELIA_CITY_NAMES : VALORIA_CITY_NAMES;
  const name =
    customName?.trim() ||
    pool.find((n) => !usedNames.has(n)) ||
    `${factionDisplayName(settler.owner)} Outpost ${state.cities.length + 1}`;

  const hasCapital = state.cities.some((c) => c.owner === settler.owner && c.isCapital);
  const newCity: CivCity = {
    id: `city-${state.nextEntitySeq}`,
    name,
    owner: settler.owner,
    q: settler.q,
    r: settler.r,
    isCapital: !hasCapital,
    population: 1,
    foodStored: 0,
    hp: 100,
    maxHp: 100,
    defense: 14,
    buildings: [],
    currentProduction: state.unlockedTechs.includes('pottery') ? 'granary' : 'warrior',
    productionProgress: 0,
  };

  const claimedCoords = new Set(
    hexesWithinRadius(settler, 1).map((c) => hexKey(c.q, c.r)),
  );
  const tiles = state.tiles.map((tile) => {
    if (
      claimedCoords.has(tile.key) &&
      tile.owner === null &&
      tile.terrain !== 'ocean'
    ) {
      return { ...tile, owner: settler.owner };
    }
    if (tile.q === settler.q && tile.r === settler.r) {
      return { ...tile, owner: settler.owner };
    }
    return tile;
  });

  const units = state.units.filter((u) => u.id !== unitId);
  const updatedBase: CampaignState = {
    ...state,
    nextEntitySeq: state.nextEntitySeq + 1,
    tiles,
    cities: [...state.cities, newCity],
    units,
  };

  const { state: withChronicle } = appendChronicle(
    updatedBase,
    'founding',
    `${name} Founded`,
    `${factionDisplayName(settler.owner)} settlers established ${name} at (${settler.q}, ${settler.r}).`,
  );

  return recomputeVisibility(withChronicle);
}

export function canImproveTile(
  state: CampaignState,
  unitId: string,
  improvement: ImprovementType,
): { ok: boolean; reason?: string } {
  const unit = state.units.find((u) => u.id === unitId);
  if (!unit || unit.type !== 'worker') {
    return { ok: false, reason: 'Only a Worker can build tile improvements.' };
  }
  if (unit.movesLeft <= 0) {
    return { ok: false, reason: 'Worker has no movement points remaining this turn.' };
  }
  const tile = state.tiles.find((t) => t.q === unit.q && t.r === unit.r);
  if (!tile) return { ok: false, reason: 'Tile not found.' };
  if (tile.improvement === improvement) {
    return { ok: false, reason: `This tile already has a ${improvement}.` };
  }

  const techs =
    unit.owner === state.playerFaction ? state.unlockedTechs : state.rivalUnlockedTechs;
  if (improvement === 'farm') {
    if (!techs.includes('agriculture')) {
      return { ok: false, reason: 'Requires Agriculture technology.' };
    }
    const farmable =
      tile.terrain === 'grassland' ||
      tile.terrain === 'plains' ||
      tile.resource === 'wheat';
    if (!farmable) {
      return { ok: false, reason: 'Farms can only be built on Grassland, Plains, or Wheat.' };
    }
    return { ok: true };
  }

  if (!techs.includes('mining')) {
    return { ok: false, reason: 'Requires Mining technology.' };
  }
  const minable =
    tile.terrain === 'hills' ||
    tile.resource === 'iron' ||
    tile.resource === 'gold';
  if (!minable) {
    return { ok: false, reason: 'Mines can only be built on Hills, Iron, or Gold tiles.' };
  }
  return { ok: true };
}

export function improveTile(
  state: CampaignState,
  unitId: string,
  improvement: ImprovementType,
): CampaignState {
  const check = canImproveTile(state, unitId, improvement);
  if (!check.ok) return state;

  const worker = state.units.find((u) => u.id === unitId)!;
  const tiles = state.tiles.map((t) =>
    t.q === worker.q && t.r === worker.r ? { ...t, improvement } : t,
  );
  const units = state.units.map((u) =>
    u.id === unitId ? { ...u, movesLeft: 0, fortified: false } : u,
  );

  const label = improvement === 'farm' ? 'Farm' : 'Mine';
  const { state: withChronicle } = appendChronicle(
    { ...state, tiles, units },
    'improvement',
    `${label} Completed`,
    `${factionDisplayName(worker.owner)} Workers constructed a ${label} at (${worker.q}, ${worker.r}).`,
  );
  return withChronicle;
}

export function resolveCombat(
  state: CampaignState,
  attackerId: string,
  targetCoord: AxialCoord,
): CombatResolution | null {
  const attacker = state.units.find((u) => u.id === attackerId);
  if (!attacker) return null;

  const targets = getAttackableTargets(state, attackerId);
  const target = targets.find((t) => t.q === targetCoord.q && t.r === targetCoord.r);
  if (!target) return null;

  const spec = UNIT_SPECS[attacker.type];
  const isRanged = spec.rangedStrength > 0;
  const damageDealt = target.estimatedDamageDealt;
  const damageTaken = target.estimatedDamageTaken;

  let units = [...state.units];
  let cities = [...state.cities];
  let tiles = [...state.tiles];
  let targetDefeated = false;
  let attackerDefeated = false;
  let cityCaptured = false;

  const newAttackerHp = attacker.hp - damageTaken;
  if (newAttackerHp <= 0) {
    attackerDefeated = true;
    units = units.filter((u) => u.id !== attacker.id);
  } else {
    units = units.map((u) =>
      u.id === attacker.id
        ? {
            ...u,
            hp: newAttackerHp,
            movesLeft: 0,
            hasAttacked: true,
            fortified: false,
          }
        : u,
    );
  }

  let summary = '';
  if (target.kind === 'unit') {
    const defender = units.find((u) => u.id === target.targetId);
    if (defender) {
      const remainingHp = defender.hp - damageDealt;
      if (remainingHp <= 0) {
        targetDefeated = true;
        units = units.filter((u) => u.id !== defender.id);
        if (!isRanged && !attackerDefeated) {
          const enemyCityAtTile = cities.find(
            (c) => c.q === defender.q && c.r === defender.r && c.owner !== attacker.owner,
          );
          if (!enemyCityAtTile) {
            units = units.map((u) =>
              u.id === attacker.id ? { ...u, q: defender.q, r: defender.r } : u,
            );
          }
        }
        summary = `${factionDisplayName(attacker.owner)} ${spec.name} defeated ${target.targetName} (${damageDealt} dmg).`;
      } else {
        units = units.map((u) =>
          u.id === defender.id ? { ...u, hp: remainingHp } : u,
        );
        summary = `${factionDisplayName(attacker.owner)} ${spec.name} struck ${target.targetName} for ${damageDealt} dmg${
          damageTaken > 0 ? ` (took ${damageTaken})` : ''
        }.`;
      }
    }
  } else {
    const city = cities.find((c) => c.id === target.targetId);
    if (city) {
      const remainingHp = city.hp - damageDealt;
      if (remainingHp <= 0 && !isRanged && !attackerDefeated) {
        targetDefeated = true;
        cityCaptured = true;
        cities = cities.map((c) =>
          c.id === city.id
            ? {
                ...c,
                owner: attacker.owner,
                isCapital: false,
                hp: 50,
                productionProgress: 0,
                currentProduction: 'warrior',
              }
            : c,
        );
        const claimed = new Set(hexesWithinRadius(city, 1).map((c) => hexKey(c.q, c.r)));
        tiles = tiles.map((t) =>
          claimed.has(t.key) && t.owner === city.owner ? { ...t, owner: attacker.owner } : t,
        );
        units = units.map((u) =>
          u.id === attacker.id ? { ...u, q: city.q, r: city.r } : u,
        );
        summary = `${factionDisplayName(attacker.owner)} captured ${city.name}!`;
      } else {
        const clampedHp = Math.max(isRanged ? 1 : 0, remainingHp);
        cities = cities.map((c) => (c.id === city.id ? { ...c, hp: clampedHp } : c));
        summary = `${factionDisplayName(attacker.owner)} ${spec.name} besieged ${city.name} for ${damageDealt} dmg.`;
      }
    }
  }

  const nextBase = recomputeVisibility({ ...state, units, cities, tiles });
  const { state: withChronicle } = appendChronicle(
    nextBase,
    'combat',
    cityCaptured ? `${target.targetName} Captured` : 'Tactical Engagement',
    summary,
  );

  return {
    state: withChronicle,
    damageDealt,
    damageTaken,
    targetDefeated,
    attackerDefeated,
    cityCaptured,
    summary,
  };
}

export function selectResearch(
  state: CampaignState,
  techId: TechId,
  options: { readonly allowPrerequisiteRedirect?: boolean } = {},
): CampaignState {
  if (state.unlockedTechs.includes(techId)) return state;
  if (isTechResearchable(state, techId)) {
    return { ...state, activeTechId: techId };
  }
  if (options.allowPrerequisiteRedirect) {
    const prereq = findNextPrerequisiteForTech(state.unlockedTechs, techId);
    if (prereq && isTechResearchable(state, prereq)) {
      return { ...state, activeTechId: prereq };
    }
  }
  return state;
}

export function setCityProduction(
  state: CampaignState,
  cityId: string,
  itemId: ProductionItemId,
): CampaignState {
  const city = state.cities.find((c) => c.id === cityId);
  if (!city || city.owner !== state.playerFaction) return state;
  if (!isProductionAvailable(state, city, itemId)) return state;
  const cities = state.cities.map((c) =>
    c.id === cityId ? { ...c, currentProduction: itemId } : c,
  );
  return { ...state, cities };
}

export function enactCouncilDirective(
  state: CampaignState,
  directive: CouncilDirective,
  preferredCityId?: string | null,
): CouncilEnactmentResult {
  let nextState = state;
  let appliedTechId: TechId | null = null;

  const techTarget = findNextPrerequisiteForTech(
    nextState.unlockedTechs,
    directive.recommendedTechId,
  );
  if (techTarget && isTechResearchable(nextState, techTarget)) {
    nextState = { ...nextState, activeTechId: techTarget };
    appliedTechId = techTarget;
  }

  const targetCity =
    nextState.cities.find(
      (c) => c.id === preferredCityId && c.owner === nextState.playerFaction,
    ) ??
    nextState.cities.find((c) => c.owner === nextState.playerFaction && c.isCapital) ??
    nextState.cities.find((c) => c.owner === nextState.playerFaction) ??
    null;

  let appliedProduction: ProductionItemId | null = null;
  if (targetCity) {
    if (isProductionAvailable(nextState, targetCity, directive.recommendedProduction)) {
      nextState = setCityProduction(
        nextState,
        targetCity.id,
        directive.recommendedProduction,
      );
      appliedProduction = directive.recommendedProduction;
    } else {
      // If recommended building requires a tech not yet researched, queue a defensive/growth fallback if needed
      const fallbackOrder: ProductionItemId[] = ['granary', 'warrior', 'settler', 'scout'];
      const availableFallback = fallbackOrder.find((item) =>
        isProductionAvailable(nextState, targetCity, item),
      );
      if (availableFallback) {
        nextState = setCityProduction(nextState, targetCity.id, availableFallback);
        appliedProduction = availableFallback;
      }
    }
  }

  const decreeText =
    directive.chronicleDecree.trim() ||
    `Imperial Council directed research toward ${TECH_MAP[appliedTechId ?? directive.recommendedTechId].name}.`;
  const { state: finalState, entry } = appendChronicle(
    nextState,
    'decree',
    'Royal Council Decree Enacted',
    decreeText,
  );

  return {
    state: finalState,
    appliedTechId,
    appliedProduction,
    targetCityName: targetCity?.name ?? null,
    decreeEntry: entry,
  };
}

function findSpawnHexNearCity(state: CampaignState, city: CivCity): AxialCoord | null {
  const candidates: AxialCoord[] = [
    { q: city.q, r: city.r },
    ...hexNeighbors(city),
  ];
  const tileMap = buildTileLookup(state.tiles);
  for (const coord of candidates) {
    const tile = tileMap.get(hexKey(coord.q, coord.r));
    if (!tile || !TERRAIN_META[tile.terrain].passable) continue;
    const occupied = state.units.some((u) => u.q === coord.q && u.r === coord.r);
    if (!occupied) return coord;
  }
  return null;
}

function advanceCitiesForFaction(
  state: CampaignState,
  faction: FactionId,
): CampaignState {
  let working = state;
  const factionCities = working.cities.filter((c) => c.owner === faction);

  for (const city of factionCities) {
    const yields = computeCityYields(working, city);
    let population = city.population;
    let foodStored = city.foodStored + yields.food;
    let tiles = working.tiles;

    const threshold = cityFoodThreshold(population);
    if (foodStored >= threshold) {
      foodStored -= threshold;
      population += 1;

      // Expand city territory to an adjacent unclaimed passable tile
      const expansionTile = tiles.find(
        (t) =>
          t.owner === null &&
          t.terrain !== 'ocean' &&
          hexDistance(t, city) <= 2,
      );
      if (expansionTile) {
        tiles = tiles.map((t) =>
          t.key === expansionTile.key ? { ...t, owner: faction } : t,
        );
      }

      if (faction === working.playerFaction) {
        const res = appendChronicle(
          { ...working, tiles },
          'founding',
          `${city.name} Grew to Pop ${population}`,
          `Abundant harvests expanded ${city.name} to population ${population}.`,
        );
        working = res.state;
      } else {
        working = { ...working, tiles };
      }
    }

    const prodSpec = PRODUCTION_MAP[city.currentProduction];
    let productionProgress = city.productionProgress + yields.production;
    let buildings = [...city.buildings];
    let currentProduction = city.currentProduction;
    let units = working.units;
    let nextSeq = working.nextEntitySeq;

    if (productionProgress >= prodSpec.cost) {
      productionProgress -= prodSpec.cost;
      if (prodSpec.kind === 'building' && prodSpec.buildingId) {
        if (!buildings.includes(prodSpec.buildingId)) {
          buildings.push(prodSpec.buildingId);
        }
        currentProduction = 'warrior';
        working = { ...working };
        if (faction === working.playerFaction) {
          const res = appendChronicle(
            working,
            'production',
            `${prodSpec.name} Built in ${city.name}`,
            `${city.name} completed construction of ${prodSpec.name} (${prodSpec.summary}).`,
          );
          working = res.state;
          nextSeq = working.nextEntitySeq;
        }
      } else if (prodSpec.kind === 'unit' && prodSpec.unitType) {
        const spawn = findSpawnHexNearCity(working, city);
        if (spawn) {
          const uSpec = UNIT_SPECS[prodSpec.unitType];
          const newUnit: CivUnit = {
            id: `unit-${nextSeq}`,
            type: prodSpec.unitType,
            owner: faction,
            q: spawn.q,
            r: spawn.r,
            hp: 100,
            maxHp: 100,
            movesLeft: uSpec.maxMoves,
            maxMoves: uSpec.maxMoves,
            fortified: false,
            hasAttacked: false,
          };
          nextSeq += 1;
          units = [...units, newUnit];
          if (faction === working.playerFaction) {
            const res = appendChronicle(
              { ...working, units, nextEntitySeq: nextSeq },
              'production',
              `${uSpec.name} Trained in ${city.name}`,
              `A new ${uSpec.name} mustered at ${city.name}.`,
            );
            working = res.state;
            units = working.units;
            nextSeq = working.nextEntitySeq;
          }
        }
      }
    }

    const healedHp = Math.min(city.maxHp, city.hp + 10);
    const updatedCities = working.cities.map((c) =>
      c.id === city.id
        ? {
            ...c,
            population,
            foodStored,
            hp: healedHp,
            buildings,
            currentProduction,
            productionProgress,
          }
        : c,
    );

    working = {
      ...working,
      cities: updatedCities,
      units,
      nextEntitySeq: nextSeq,
    };
  }

  return working;
}

function advancePlayerScience(state: CampaignState, scienceGain: number): CampaignState {
  let activeTechId = state.activeTechId;
  if (!activeTechId || state.unlockedTechs.includes(activeTechId)) {
    activeTechId = getResearchableTechs(state)[0]?.id ?? null;
  }
  if (!activeTechId) return state;

  const tech = TECH_MAP[activeTechId];
  const prev = state.techProgress[activeTechId] ?? 0;
  const total = prev + scienceGain;

  if (total >= tech.cost) {
    const unlockedTechs: TechId[] = [...state.unlockedTechs, activeTechId];
    const nextProgress = { ...state.techProgress, [activeTechId]: tech.cost };
    const tempState: CampaignState = {
      ...state,
      unlockedTechs,
      techProgress: nextProgress,
      activeTechId: null,
    };
    const nextAvailable = getResearchableTechs(tempState)[0]?.id ?? null;
    const { state: withChronicle } = appendChronicle(
      { ...tempState, activeTechId: nextAvailable },
      'research',
      `Discovered ${tech.name}`,
      `${tech.name} researched! ${tech.summary}`,
    );
    return withChronicle;
  }

  return {
    ...state,
    activeTechId,
    techProgress: { ...state.techProgress, [activeTechId]: total },
  };
}

function runAiFactionTurn(state: CampaignState, faction: 'valoria' | 'barbarians'): CampaignState {
  let working = state;

  // Refresh AI unit movement
  working = {
    ...working,
    units: working.units.map((u) =>
      u.owner === faction
        ? {
            ...u,
            movesLeft: u.maxMoves,
            hasAttacked: false,
            hp: u.fortified ? Math.min(u.maxHp, u.hp + 12) : u.hp,
          }
        : u,
    ),
  };

  const aiUnitIds = working.units.filter((u) => u.owner === faction).map((u) => u.id);

  for (const unitId of aiUnitIds) {
    const unit = working.units.find((u) => u.id === unitId);
    if (!unit) continue;

    // 1. If already able to attack an enemy, engage!
    const immediateTargets = getAttackableTargets(working, unit.id);
    if (immediateTargets.length > 0) {
      immediateTargets.sort((a, b) => b.estimatedDamageDealt - a.estimatedDamageDealt);
      const outcome = resolveCombat(working, unit.id, immediateTargets[0]);
      if (outcome) {
        working = outcome.state;
        continue;
      }
    }

    // 2. Otherwise move toward nearest Aurelia unit or city (or rival for barbarians)
    const enemies: AxialCoord[] = [
      ...working.units.filter((u) => u.owner !== faction),
      ...working.cities.filter((c) => c.owner !== faction),
    ];
    if (enemies.length === 0) continue;

    enemies.sort((a, b) => hexDistance(unit, a) - hexDistance(unit, b));
    const goal = enemies[0];
    const currentDist = hexDistance(unit, goal);

    // Barbarians patrol aggressively within 5 hexes; Valoria advances within 6 hexes
    const engageRadius = faction === 'valoria' ? 6 : 5;
    if (currentDist <= engageRadius && unit.movesLeft > 0) {
      const reachable = [...getReachableHexes(working, unit.id).values()];
      if (reachable.length > 0) {
        reachable.sort((a, b) => {
          const da = hexDistance(a, goal);
          const db = hexDistance(b, goal);
          if (da !== db) return da - db;
          return a.cost - b.cost;
        });
        const bestMove = reachable[0];
        if (hexDistance(bestMove, goal) < currentDist) {
          working = moveUnit(working, unit.id, bestMove);
          // Check if we can strike after advancing
          const postTargets = getAttackableTargets(working, unit.id);
          if (postTargets.length > 0) {
            const outcome = resolveCombat(working, unit.id, postTargets[0]);
            if (outcome) working = outcome.state;
          }
        }
      }
    }
  }

  return working;
}

export function advanceTurn(state: CampaignState): CampaignState {
  const playerYields = computeEmpireYields(state, state.playerFaction);
  const nextTurn = state.turn + 1;
  const nextYear = -4000 + (nextTurn - 1) * 40;

  // 1. Advance turn counter & treasury
  let working: CampaignState = {
    ...state,
    turn: nextTurn,
    year: nextYear,
    gold: state.gold + playerYields.gold,
  };

  // 2. Resolve Aurelia city growth, production, and science
  working = advanceCitiesForFaction(working, state.playerFaction);
  working = advancePlayerScience(working, playerYields.science);

  // 3. Resolve Rival Valoria city growth & AI unit turns, plus Barbarian raiders
  working = advanceCitiesForFaction(working, 'valoria');
  working = runAiFactionTurn(working, 'valoria');
  working = runAiFactionTurn(working, 'barbarians');

  // 4. Refresh Aurelia unit movement points & heal fortified units
  working = {
    ...working,
    units: working.units.map((u) => {
      if (u.owner !== state.playerFaction) return u;
      const heal = u.fortified ? 15 : 5;
      return {
        ...u,
        movesLeft: u.maxMoves,
        hasAttacked: false,
        hp: Math.min(u.maxHp, u.hp + heal),
      };
    }),
  };

  return recomputeVisibility(working);
}

export function formatYear(year: number): string {
  return year < 0 ? `${Math.abs(year)} BC` : `${year} AD`;
}

export function isValidCampaignState(value: unknown): value is CampaignState {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const obj = value as Record<string, unknown>;
  return (
    obj.version === 1 &&
    typeof obj.turn === 'number' &&
    typeof obj.gold === 'number' &&
    Array.isArray(obj.tiles) &&
    obj.tiles.length > 0 &&
    Array.isArray(obj.cities) &&
    Array.isArray(obj.units) &&
    Array.isArray(obj.unlockedTechs) &&
    Array.isArray(obj.chronicle)
  );
}
