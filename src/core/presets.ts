import {
  hexKey,
  hexesWithinRadius,
  recomputeVisibility,
  type CampaignState,
  type CivCity,
  type CivUnit,
  type FactionId,
  type HexTile,
  type ResourceType,
  type ScenarioId,
  type TechId,
  type TerrainType,
} from './civ';

export interface ScenarioDescriptor {
  readonly id: ScenarioId;
  readonly name: string;
  readonly subtitle: string;
  readonly difficulty: string;
}

export const SCENARIO_DESCRIPTORS: readonly ScenarioDescriptor[] = Object.freeze([
  {
    id: 'continent_dawn',
    name: 'Continent Dawn',
    subtitle: 'Classic fertile river valley opening vs rival Valoria & northern Barbarians',
    difficulty: 'Prince',
  },
  {
    id: 'archipelago_trade',
    name: 'Archipelago Trade',
    subtitle: 'Gold-rich coastal islands linked by narrow land bridges across azure seas',
    difficulty: 'King',
  },
  {
    id: 'borderlands_skirmish',
    name: 'Borderlands Skirmish',
    subtitle: 'Contested iron hills frontier with Archers & Warriors poised for early battle',
    difficulty: 'Emperor',
  },
]);

interface TileSpec {
  readonly terrain: TerrainType;
  readonly resource?: ResourceType;
}

function buildRectangularAxialGrid(
  cols: number,
  rows: number,
  specAt: (col: number, row: number) => TileSpec,
): HexTile[] {
  const tiles: HexTile[] = [];
  for (let r = 0; r < rows; r += 1) {
    const qOffset = -Math.floor(r / 2);
    for (let col = 0; col < cols; col += 1) {
      const q = col + qOffset;
      const spec = specAt(col, r);
      tiles.push({
        key: hexKey(q, r),
        q,
        r,
        terrain: spec.terrain,
        ...(spec.resource ? { resource: spec.resource } : {}),
        owner: null,
        visibility: 'unexplored',
      });
    }
  }
  return tiles;
}

function claimCityBorders(
  tiles: readonly HexTile[],
  cities: readonly CivCity[],
): HexTile[] {
  const ownerByKey = new Map<string, FactionId>();
  for (const city of cities) {
    for (const coord of hexesWithinRadius(city, 1)) {
      const k = hexKey(coord.q, coord.r);
      if (!ownerByKey.has(k)) {
        ownerByKey.set(k, city.owner);
      }
    }
  }
  return tiles.map((t) => {
    const claimed = ownerByKey.get(t.key);
    if (claimed && t.terrain !== 'ocean') {
      return { ...t, owner: claimed };
    }
    return t;
  });
}

function createContinentDawn(): CampaignState {
  // 11 cols x 7 rows offset-rectangular axial map
  const layout: readonly string[] = [
    'O G F H M H F P G O O',
    'O G W G F H D P G O O',
    'G G P G H I H F G P O',
    'G W G P F M H P W G O',
    'O G P H G F P H G O O',
    'O O G F D G H F G O O',
    'O O O G P G G O O O O',
  ];

  const tiles = buildRectangularAxialGrid(11, 7, (col, row) => {
    const token = layout[row].split(' ')[col] ?? 'O';
    // Inject strategic resources on iconic map spots
    if (row === 1 && col === 2) return { terrain: 'grassland', resource: 'wheat' };
    if (row === 2 && col === 5) return { terrain: 'hills', resource: 'iron' };
    if (row === 3 && col === 1) return { terrain: 'grassland', resource: 'wheat' };
    if (row === 3 && col === 8) return { terrain: 'plains', resource: 'wheat' };
    if (row === 1 && col === 6) return { terrain: 'desert', resource: 'gold' };
    if (row === 4 && col === 3) return { terrain: 'hills', resource: 'gold' };
    if (row === 2 && col === 2) return { terrain: 'plains', resource: 'horses' };
    if (row === 4 && col === 6) return { terrain: 'plains', resource: 'horses' };

    switch (token) {
      case 'O':
        return { terrain: 'ocean' };
      case 'G':
      case 'W':
        return { terrain: 'grassland' };
      case 'P':
        return { terrain: 'plains' };
      case 'F':
        return { terrain: 'forest' };
      case 'H':
      case 'I':
        return { terrain: 'hills' };
      case 'M':
        return { terrain: 'mountain' };
      case 'D':
        return { terrain: 'desert' };
      default:
        return { terrain: 'grassland' };
    }
  });

  // Note: row 3 has qOffset = -1, so col 2 -> q=1,r=3; col 8 -> q=7,r=3
  const cities: CivCity[] = [
    {
      id: 'city-1',
      name: 'Aurelia Prime',
      owner: 'aurelia',
      q: 1,
      r: 3,
      isCapital: true,
      population: 2,
      foodStored: 6,
      hp: 100,
      maxHp: 100,
      defense: 15,
      buildings: [],
      currentProduction: 'warrior',
      productionProgress: 10,
    },
    {
      id: 'city-2',
      name: 'Valoria Hold',
      owner: 'valoria',
      q: 7,
      r: 3,
      isCapital: true,
      population: 2,
      foodStored: 4,
      hp: 100,
      maxHp: 100,
      defense: 15,
      buildings: [],
      currentProduction: 'warrior',
      productionProgress: 8,
    },
  ];

  const units: CivUnit[] = [
    {
      id: 'unit-1',
      type: 'warrior',
      owner: 'aurelia',
      q: 2,
      r: 3,
      hp: 100,
      maxHp: 100,
      movesLeft: 2,
      maxMoves: 2,
      fortified: false,
      hasAttacked: false,
    },
    {
      id: 'unit-2',
      type: 'scout',
      owner: 'aurelia',
      q: 2,
      r: 2,
      hp: 100,
      maxHp: 100,
      movesLeft: 3,
      maxMoves: 3,
      fortified: false,
      hasAttacked: false,
    },
    {
      id: 'unit-3',
      type: 'worker',
      owner: 'aurelia',
      q: 0,
      r: 3,
      hp: 100,
      maxHp: 100,
      movesLeft: 2,
      maxMoves: 2,
      fortified: false,
      hasAttacked: false,
    },
    {
      id: 'unit-4',
      type: 'settler',
      owner: 'aurelia',
      q: 1,
      r: 4,
      hp: 100,
      maxHp: 100,
      movesLeft: 2,
      maxMoves: 2,
      fortified: false,
      hasAttacked: false,
    },
    // Barbarian raider in the northern woods near Aurelia's scout
    {
      id: 'unit-5',
      type: 'warrior',
      owner: 'barbarians',
      q: 3,
      r: 1,
      hp: 85,
      maxHp: 100,
      movesLeft: 2,
      maxMoves: 2,
      fortified: false,
      hasAttacked: false,
    },
    // Rival Valoria patrol
    {
      id: 'unit-6',
      type: 'warrior',
      owner: 'valoria',
      q: 6,
      r: 3,
      hp: 100,
      maxHp: 100,
      movesLeft: 2,
      maxMoves: 2,
      fortified: false,
      hasAttacked: false,
    },
    {
      id: 'unit-7',
      type: 'scout',
      owner: 'valoria',
      q: 6,
      r: 2,
      hp: 100,
      maxHp: 100,
      movesLeft: 3,
      maxMoves: 3,
      fortified: false,
      hasAttacked: false,
    },
  ];

  const base: CampaignState = {
    version: 1,
    scenarioId: 'continent_dawn',
    scenarioName: 'Continent Dawn',
    turn: 1,
    year: -4000,
    playerFaction: 'aurelia',
    gold: 45,
    unlockedTechs: ['agriculture'],
    activeTechId: 'pottery',
    techProgress: { agriculture: 20, pottery: 6 },
    rivalUnlockedTechs: ['agriculture'],
    tiles: claimCityBorders(tiles, cities),
    cities,
    units,
    chronicle: [
      {
        id: 'chr-1',
        turn: 1,
        category: 'founding',
        title: 'Dawn of Aurelia',
        detail:
          'Aurelia Prime rises along the fertile valley. Scouts spot Barbarian campfires to the north and Valorian banners beyond the central mountains.',
      },
    ],
    nextEntitySeq: 20,
  };

  return recomputeVisibility(base);
}

function createArchipelagoTrade(): CampaignState {
  const layout: readonly string[] = [
    'O O G H O O O G F O O',
    'O G P G O O G H G O O',
    'O G G P G P G P G O O',
    'O O F G O O F G H O O',
    'O G H G P G P G O O O',
    'O O G F O O G P G O O',
    'O O O O O O O G O O O',
  ];

  const tiles = buildRectangularAxialGrid(11, 7, (col, row) => {
    const token = layout[row].split(' ')[col] ?? 'O';
    if (row === 1 && col === 3) return { terrain: 'grassland', resource: 'wheat' };
    if (row === 0 && col === 3) return { terrain: 'hills', resource: 'gold' };
    if (row === 4 && col === 2) return { terrain: 'hills', resource: 'gold' };
    if (row === 2 && col === 5) return { terrain: 'plains', resource: 'horses' };
    if (row === 1 && col === 7) return { terrain: 'hills', resource: 'iron' };
    if (row === 3 && col === 8) return { terrain: 'hills', resource: 'gold' };

    switch (token) {
      case 'O':
        return { terrain: 'ocean' };
      case 'G':
        return { terrain: 'grassland' };
      case 'P':
        return { terrain: 'plains' };
      case 'F':
        return { terrain: 'forest' };
      case 'H':
        return { terrain: 'hills' };
      default:
        return { terrain: 'ocean' };
    }
  });

  const cities: CivCity[] = [
    {
      id: 'city-1',
      name: 'Vespera Bay',
      owner: 'aurelia',
      q: 1,
      r: 2,
      isCapital: true,
      population: 2,
      foodStored: 8,
      hp: 100,
      maxHp: 100,
      defense: 15,
      buildings: ['granary'],
      currentProduction: 'library',
      productionProgress: 12,
    },
    {
      id: 'city-2',
      name: 'Crimson Spire',
      owner: 'valoria',
      q: 7,
      r: 2,
      isCapital: true,
      population: 2,
      foodStored: 5,
      hp: 100,
      maxHp: 100,
      defense: 15,
      buildings: [],
      currentProduction: 'warrior',
      productionProgress: 10,
    },
  ];

  const units: CivUnit[] = [
    {
      id: 'unit-1',
      type: 'scout',
      owner: 'aurelia',
      q: 3,
      r: 2,
      hp: 100,
      maxHp: 100,
      movesLeft: 3,
      maxMoves: 3,
      fortified: false,
      hasAttacked: false,
    },
    {
      id: 'unit-2',
      type: 'warrior',
      owner: 'aurelia',
      q: 2,
      r: 2,
      hp: 100,
      maxHp: 100,
      movesLeft: 2,
      maxMoves: 2,
      fortified: false,
      hasAttacked: false,
    },
    {
      id: 'unit-3',
      type: 'worker',
      owner: 'aurelia',
      q: 2,
      r: 1,
      hp: 100,
      maxHp: 100,
      movesLeft: 2,
      maxMoves: 2,
      fortified: false,
      hasAttacked: false,
    },
    {
      id: 'unit-4',
      type: 'settler',
      owner: 'aurelia',
      q: 1,
      r: 4,
      hp: 100,
      maxHp: 100,
      movesLeft: 2,
      maxMoves: 2,
      fortified: false,
      hasAttacked: false,
    },
    {
      id: 'unit-5',
      type: 'warrior',
      owner: 'barbarians',
      q: 4,
      r: 4,
      hp: 80,
      maxHp: 100,
      movesLeft: 2,
      maxMoves: 2,
      fortified: false,
      hasAttacked: false,
    },
    {
      id: 'unit-6',
      type: 'warrior',
      owner: 'valoria',
      q: 6,
      r: 2,
      hp: 100,
      maxHp: 100,
      movesLeft: 2,
      maxMoves: 2,
      fortified: false,
      hasAttacked: false,
    },
  ];

  const unlockedTechs: TechId[] = ['agriculture', 'pottery', 'writing'];
  const base: CampaignState = {
    version: 1,
    scenarioId: 'archipelago_trade',
    scenarioName: 'Archipelago Trade',
    turn: 1,
    year: -3600,
    playerFaction: 'aurelia',
    gold: 85,
    unlockedTechs,
    activeTechId: 'calendar',
    techProgress: { agriculture: 20, pottery: 35, writing: 55, calendar: 14 },
    rivalUnlockedTechs: ['agriculture', 'pottery'],
    tiles: claimCityBorders(tiles, cities),
    cities,
    units,
    chronicle: [
      {
        id: 'chr-1',
        turn: 1,
        category: 'founding',
        title: 'Straits of Vespera',
        detail:
          'Aurelian merchants control the western gold islands. Secure the central causeways before Valoria claims the archipelago.',
      },
    ],
    nextEntitySeq: 20,
  };

  return recomputeVisibility(base);
}

function createBorderlandsSkirmish(): CampaignState {
  const layout: readonly string[] = [
    'M H F P G F H M H F P',
    'H G P H F H P G H F P',
    'G P H D H P H F P G H',
    'G F P H P H P F G P H',
    'H G F P H M H P F G H',
    'O G P G F H P G P F O',
    'O O G P H G P G O O O',
  ];

  const tiles = buildRectangularAxialGrid(11, 7, (col, row) => {
    const token = layout[row].split(' ')[col] ?? 'P';
    if (row === 2 && col === 4) return { terrain: 'hills', resource: 'iron' };
    if (row === 3 && col === 5) return { terrain: 'hills', resource: 'iron' };
    if (row === 1 && col === 1) return { terrain: 'grassland', resource: 'wheat' };
    if (row === 4 && col === 2) return { terrain: 'plains', resource: 'horses' };
    if (row === 2 && col === 3) return { terrain: 'desert', resource: 'gold' };
    if (row === 3 && col === 8) return { terrain: 'grassland', resource: 'wheat' };

    switch (token) {
      case 'O':
        return { terrain: 'ocean' };
      case 'G':
        return { terrain: 'grassland' };
      case 'P':
        return { terrain: 'plains' };
      case 'F':
        return { terrain: 'forest' };
      case 'H':
        return { terrain: 'hills' };
      case 'M':
        return { terrain: 'mountain' };
      case 'D':
        return { terrain: 'desert' };
      default:
        return { terrain: 'plains' };
    }
  });

  const cities: CivCity[] = [
    {
      id: 'city-1',
      name: 'Cobalt Keep',
      owner: 'aurelia',
      q: 1,
      r: 3,
      isCapital: true,
      population: 3,
      foodStored: 10,
      hp: 100,
      maxHp: 100,
      defense: 17,
      buildings: ['barracks'],
      currentProduction: 'archer',
      productionProgress: 18,
    },
    {
      id: 'city-2',
      name: 'Redmarch',
      owner: 'valoria',
      q: 7,
      r: 3,
      isCapital: true,
      population: 3,
      foodStored: 8,
      hp: 100,
      maxHp: 100,
      defense: 16,
      buildings: ['barracks'],
      currentProduction: 'warrior',
      productionProgress: 15,
    },
  ];

  const units: CivUnit[] = [
    {
      id: 'unit-1',
      type: 'warrior',
      owner: 'aurelia',
      q: 3,
      r: 3,
      hp: 100,
      maxHp: 100,
      movesLeft: 2,
      maxMoves: 2,
      fortified: false,
      hasAttacked: false,
    },
    {
      id: 'unit-2',
      type: 'archer',
      owner: 'aurelia',
      q: 2,
      r: 3,
      hp: 100,
      maxHp: 100,
      movesLeft: 2,
      maxMoves: 2,
      fortified: false,
      hasAttacked: false,
    },
    {
      id: 'unit-3',
      type: 'worker',
      owner: 'aurelia',
      q: 2,
      r: 2,
      hp: 100,
      maxHp: 100,
      movesLeft: 2,
      maxMoves: 2,
      fortified: false,
      hasAttacked: false,
    },
    // Immediate enemy engagement across the iron hills
    {
      id: 'unit-4',
      type: 'warrior',
      owner: 'valoria',
      q: 4,
      r: 3,
      hp: 90,
      maxHp: 100,
      movesLeft: 2,
      maxMoves: 2,
      fortified: false,
      hasAttacked: false,
    },
    {
      id: 'unit-5',
      type: 'archer',
      owner: 'valoria',
      q: 5,
      r: 3,
      hp: 100,
      maxHp: 100,
      movesLeft: 2,
      maxMoves: 2,
      fortified: false,
      hasAttacked: false,
    },
    {
      id: 'unit-6',
      type: 'warrior',
      owner: 'barbarians',
      q: 4,
      r: 1,
      hp: 85,
      maxHp: 100,
      movesLeft: 2,
      maxMoves: 2,
      fortified: false,
      hasAttacked: false,
    },
  ];

  const unlockedTechs: TechId[] = ['agriculture', 'mining', 'archery', 'bronze_working'];
  const base: CampaignState = {
    version: 1,
    scenarioId: 'borderlands_skirmish',
    scenarioName: 'Borderlands Skirmish',
    turn: 1,
    year: -2800,
    playerFaction: 'aurelia',
    gold: 60,
    unlockedTechs,
    activeTechId: 'iron_working',
    techProgress: {
      agriculture: 20,
      mining: 35,
      archery: 35,
      bronze_working: 55,
      iron_working: 22,
    },
    rivalUnlockedTechs: ['agriculture', 'mining', 'archery'],
    tiles: claimCityBorders(tiles, cities),
    cities,
    units,
    chronicle: [
      {
        id: 'chr-1',
        turn: 1,
        category: 'combat',
        title: 'Clash of the Iron Frontier',
        detail:
          'Valorian vanguard forces hold the central iron ridges. Cobalt Keep archers and warriors stand ready to strike.',
      },
    ],
    nextEntitySeq: 20,
  };

  return recomputeVisibility(base);
}

export function createScenarioCampaign(scenarioId: ScenarioId): CampaignState {
  switch (scenarioId) {
    case 'archipelago_trade':
      return createArchipelagoTrade();
    case 'borderlands_skirmish':
      return createBorderlandsSkirmish();
    case 'continent_dawn':
    default:
      return createContinentDawn();
  }
}
