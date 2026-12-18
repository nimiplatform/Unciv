import { useMemo, useState } from 'react';
import { Compass, Minus, Plus, RotateCcw } from 'lucide-react';
import {
  axialToPixel,
  buildTileLookup,
  hexKey,
  hexPolygonPoints,
  hexVertices,
  PRODUCTION_MAP,
  RESOURCE_META,
  TERRAIN_META,
  UNIT_SPECS,
  type AxialCoord,
  type CampaignState,
  type CombatTarget,
  type FactionId,
  type HexTile,
  type ReachableHex,
  type TerrainType,
  type UnitType,
} from '@/core/civ';

const HEX_SIZE = 44;

// Edge i -> (i+1)%6 in pointy-top hex corresponds to neighbor delta in this exact order:
const EDGE_NEIGHBOR_DELTAS: readonly AxialCoord[] = [
  { q: 1, r: 0 }, // edge 0->1 (East)
  { q: 0, r: 1 }, // edge 1->2 (South-East)
  { q: -1, r: 1 }, // edge 2->3 (South-West)
  { q: -1, r: 0 }, // edge 3->4 (West)
  { q: 0, r: -1 }, // edge 4->5 (North-West)
  { q: 1, r: -1 }, // edge 5->0 (North-East)
];

const TERRAIN_COLORS: Readonly<Record<TerrainType, { fill: string; stroke: string }>> = {
  grassland: { fill: '#6ca655', stroke: '#4d7f3b' },
  plains: { fill: '#bba85c', stroke: '#8f7d3a' },
  forest: { fill: '#3f7646', stroke: '#2c5933' },
  hills: { fill: '#9f8353', stroke: '#776038' },
  mountain: { fill: '#6d7c8f', stroke: '#4a5768' },
  ocean: { fill: '#1c5985', stroke: '#134264' },
  desert: { fill: '#d6ba77', stroke: '#ab8f4f' },
};

const FACTION_BORDER_STYLE: Readonly<Record<FactionId, { outer: string; inner: string }>> = {
  aurelia: { outer: '#1e3a5f', inner: '#d4af37' },
  valoria: { outer: '#7f1d1d', inner: '#f59e0b' },
  barbarians: { outer: '#334155', inner: '#ef4444' },
};

const UNIT_BADGE: Readonly<Record<UnitType, { glyph: string; short: string }>> = {
  warrior: { glyph: '⚔', short: 'WAR' },
  scout: { glyph: '⚑', short: 'SCT' },
  archer: { glyph: '➶', short: 'ARC' },
  settler: { glyph: '★', short: 'SET' },
  worker: { glyph: '⚒', short: 'WRK' },
};

interface HexMapCanvasProps {
  readonly state: CampaignState;
  readonly selectedTileKey: string | null;
  readonly selectedUnitId: string | null;
  readonly reachableHexes: ReadonlyMap<string, ReachableHex>;
  readonly attackTargets: readonly CombatTarget[];
  readonly onClickTile: (tile: HexTile) => void;
}

function renderTerrainMotif(tile: HexTile, cx: number, cy: number) {
  switch (tile.terrain) {
    case 'forest':
      return (
        <g opacity="0.62" pointerEvents="none">
          <polygon points={`${cx - 10},${cy + 8} ${cx - 4},${cy - 8} ${cx + 2},${cy + 8}`} fill="#204a29" />
          <polygon points={`${cx + 1},${cy + 10} ${cx + 8},${cy - 5} ${cx + 15},${cy + 10}`} fill="#1a3d22" />
        </g>
      );
    case 'hills':
      return (
        <g stroke="#5e4926" strokeWidth="1.8" fill="none" opacity="0.65" pointerEvents="none">
          <path d={`M ${cx - 16} ${cy + 9} Q ${cx - 6} ${cy - 4} ${cx + 4} ${cy + 9}`} />
          <path d={`M ${cx - 2} ${cy + 12} Q ${cx + 8} ${cy - 1} ${cx + 18} ${cy + 12}`} />
        </g>
      );
    case 'mountain':
      return (
        <g pointerEvents="none">
          <polygon
            points={`${cx - 18},${cy + 14} ${cx},${cy - 18} ${cx + 18},${cy + 14}`}
            fill="#475569"
            stroke="#334155"
            strokeWidth="1"
          />
          <polygon
            points={`${cx - 6},${cy - 7} ${cx},${cy - 18} ${cx + 6},${cy - 7} ${cx + 2},${cy - 9} ${cx - 2},${cy - 6}`}
            fill="#f1f5f9"
          />
        </g>
      );
    case 'ocean':
      return (
        <g stroke="#68a9d6" strokeWidth="1.3" fill="none" opacity="0.45" pointerEvents="none">
          <path d={`M ${cx - 15} ${cy - 4} Q ${cx - 7} ${cy - 9} ${cx} ${cy - 4} T ${cx + 15} ${cy - 4}`} />
          <path d={`M ${cx - 12} ${cy + 7} Q ${cx - 4} ${cy + 2} ${cx + 4} ${cy + 7} T ${cx + 16} ${cy + 7}`} />
        </g>
      );
    case 'desert':
      return (
        <path
          d={`M ${cx - 16} ${cy + 7} Q ${cx - 4} ${cy} ${cx + 6} ${cy + 6} T ${cx + 18} ${cy + 5}`}
          stroke="#9e7f3a"
          strokeWidth="1.4"
          fill="none"
          opacity="0.55"
          pointerEvents="none"
        />
      );
    default:
      return null;
  }
}

export function HexMapCanvas({
  state,
  selectedTileKey,
  selectedUnitId,
  reachableHexes,
  attackTargets,
  onClickTile,
}: HexMapCanvasProps) {
  const [zoom, setZoom] = useState(1);

  const tileLookup = useMemo(() => buildTileLookup(state.tiles), [state.tiles]);

  const attackByKey = useMemo(() => {
    const map = new Map<string, CombatTarget>();
    for (const t of attackTargets) {
      map.set(t.key, t);
    }
    return map;
  }, [attackTargets]);

  const cityByKey = useMemo(() => {
    const map = new Map<string, (typeof state.cities)[number]>();
    for (const c of state.cities) {
      map.set(hexKey(c.q, c.r), c);
    }
    return map;
  }, [state.cities]);

  const unitByKey = useMemo(() => {
    const map = new Map<string, (typeof state.units)[number]>();
    for (const u of state.units) {
      map.set(hexKey(u.q, u.r), u);
    }
    return map;
  }, [state.units]);

  const bounds = useMemo(() => {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const tile of state.tiles) {
      const { x, y } = axialToPixel(tile.q, tile.r, HEX_SIZE);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const padX = HEX_SIZE * 1.6;
    const padY = HEX_SIZE * 1.8;
    return {
      x: minX - padX,
      y: minY - padY,
      width: maxX - minX + padX * 2,
      height: maxY - minY + padY * 2,
    };
  }, [state.tiles]);

  const borderSegments = useMemo(() => {
    const segments: {
      key: string;
      owner: FactionId;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
    }[] = [];

    for (const tile of state.tiles) {
      if (!tile.owner || tile.visibility === 'unexplored') continue;
      const { x, y } = axialToPixel(tile.q, tile.r, HEX_SIZE);
      const verts = hexVertices(x, y, HEX_SIZE - 1.5);
      for (let i = 0; i < 6; i += 1) {
        const delta = EDGE_NEIGHBOR_DELTAS[i];
        const neighbor = tileLookup.get(hexKey(tile.q + delta.q, tile.r + delta.r));
        if (!neighbor || neighbor.owner !== tile.owner) {
          const p1 = verts[i];
          const p2 = verts[(i + 1) % 6];
          segments.push({
            key: `${tile.key}-e${i}`,
            owner: tile.owner,
            x1: p1.x,
            y1: p1.y,
            x2: p2.x,
            y2: p2.y,
          });
        }
      }
    }
    return segments;
  }, [state.tiles, tileLookup]);

  const exploredCount = state.tiles.filter((t) => t.visibility !== 'unexplored').length;
  const explorePct = Math.round((exploredCount / Math.max(1, state.tiles.length)) * 100);

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[var(--civ-map-bg)]">
      {/* Subtle floating map legend & zoom controls */}
      <div className="pointer-events-none absolute top-3 left-3 z-10 flex flex-wrap items-center gap-2">
        <div className="pointer-events-auto flex items-center gap-1.5 rounded-lg border border-[#d4af37]/35 bg-[#0f2036]/90 px-2.5 py-1 text-[11px] text-[#e9dfc5] shadow-md backdrop-blur">
          <Compass className="h-3.5 w-3.5 text-[#d4af37]" />
          <span>Map Explored: {explorePct}%</span>
          <span className="opacity-40">|</span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#d4af37]" />
            Aurelia
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-red-500" />
            Valoria
          </span>
        </div>
      </div>

      <div className="absolute right-3 bottom-3 z-10 flex items-center gap-1 rounded-lg border border-[#d4af37]/35 bg-[#0f2036]/90 p-1 shadow-md backdrop-blur">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.15).toFixed(2)))}
          className="rounded p-1.5 text-[#e8dec3] hover:bg-white/10"
          aria-label="Zoom out map"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span className="min-w-10 text-center text-[11px] font-semibold text-[#f3d673]">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(1.45, +(z + 0.15).toFixed(2)))}
          className="rounded p-1.5 text-[#e8dec3] hover:bg-white/10"
          aria-label="Zoom in map"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setZoom(1)}
          className="rounded p-1.5 text-[#e8dec3] hover:bg-white/10"
          aria-label="Reset map zoom"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Scrollable interactive hex viewport */}
      <div className="flex flex-1 items-center justify-center overflow-auto p-3">
        <svg
          data-testid="civ-hex-map"
          role="img"
          aria-label="Unciv Axial Hex Strategy Map"
          viewBox={`${bounds.x} ${bounds.y} ${bounds.width} ${bounds.height}`}
          style={{
            width: `${Math.round(zoom * 100)}%`,
            maxWidth: `${Math.round(bounds.width * zoom * 1.15)}px`,
            minWidth: '640px',
          }}
          className="h-auto select-none drop-shadow-xl"
        >
          <defs>
            <pattern
              id="civ-fog-pattern"
              width="12"
              height="12"
              patternUnits="userSpaceOnUse"
            >
              <rect width="12" height="12" fill="#17283e" />
              <circle cx="3" cy="3" r="1" fill="#294366" opacity="0.55" />
              <circle cx="9" cy="9" r="1.2" fill="#1e3a5f" opacity="0.6" />
            </pattern>
          </defs>

          {/* Layer 1: Base Hex Tiles */}
          {state.tiles.map((tile) => {
            const { x, y } = axialToPixel(tile.q, tile.r, HEX_SIZE);
            const points = hexPolygonPoints(x, y, HEX_SIZE - 0.6);
            const isSelected = tile.key === selectedTileKey;
            const reachable = reachableHexes.get(tile.key);
            const attackTarget = attackByKey.get(tile.key);
            const tStyle = TERRAIN_COLORS[tile.terrain];
            const isUnexplored = tile.visibility === 'unexplored';
            const isExploredDim = tile.visibility === 'explored';

            return (
              <g
                key={tile.key}
                data-hex-key={tile.key}
                className="civ-hex-tile"
                onClick={() => onClickTile(tile)}
              >
                <title>
                  {isUnexplored
                    ? `Unexplored Territory (${tile.q}, ${tile.r})`
                    : `${TERRAIN_META[tile.terrain].label} (${tile.q}, ${tile.r})${
                        tile.resource ? ` · ${RESOURCE_META[tile.resource].label}` : ''
                      }${tile.improvement ? ` · ${tile.improvement.toUpperCase()}` : ''}`}
                </title>
                <polygon
                  className="civ-hex-base"
                  points={points}
                  fill={isUnexplored ? 'url(#civ-fog-pattern)' : tStyle.fill}
                  stroke={isUnexplored ? '#233b59' : tStyle.stroke}
                  strokeWidth={1.3}
                />

                {!isUnexplored && renderTerrainMotif(tile, x, y)}

                {/* Subtle territory tint */}
                {!isUnexplored && tile.owner && (
                  <polygon
                    points={hexPolygonPoints(x, y, HEX_SIZE - 2)}
                    fill={tile.owner === 'aurelia' ? '#1e3a5f' : '#991b1b'}
                    opacity="0.16"
                    pointerEvents="none"
                  />
                )}

                {/* Resource Medallion */}
                {!isUnexplored && tile.resource && (
                  <g transform={`translate(${x - 18}, ${y - 16})`} pointerEvents="none">
                    <circle
                      r="9.5"
                      fill="#12243b"
                      stroke="#d4af37"
                      strokeWidth="1.4"
                    />
                    <text
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="8.5"
                      fontWeight="700"
                      fill="#f7e291"
                    >
                      {tile.resource === 'wheat'
                        ? 'W'
                        : tile.resource === 'iron'
                          ? 'Fe'
                          : tile.resource === 'gold'
                            ? 'Au'
                            : 'H'}
                    </text>
                  </g>
                )}

                {/* Tile Improvement badge (Farm / Mine) */}
                {!isUnexplored && tile.improvement && (
                  <g transform={`translate(${x + 17}, ${y + 15})`} pointerEvents="none">
                    <rect
                      x="-12"
                      y="-7"
                      width="24"
                      height="14"
                      rx="4"
                      fill={tile.improvement === 'farm' ? '#14532d' : '#451a03'}
                      stroke="#d4af37"
                      strokeWidth="1"
                    />
                    <text
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="7"
                      fontWeight="700"
                      fill="#fef3c7"
                    >
                      {tile.improvement === 'farm' ? 'FARM' : 'MINE'}
                    </text>
                  </g>
                )}

                {/* Fog of war twilight shading for explored-but-not-currently-visible tiles */}
                {isExploredDim && (
                  <polygon
                    points={points}
                    fill="#0d1b2c"
                    opacity="0.42"
                    pointerEvents="none"
                  />
                )}

                {/* Reachable movement highlight */}
                {reachable && (
                  <polygon
                    points={hexPolygonPoints(x, y, HEX_SIZE - 3.5)}
                    fill="#38bdf8"
                    fillOpacity="0.24"
                    stroke="#f3d673"
                    strokeWidth="2.4"
                    strokeDasharray="6 3"
                    pointerEvents="none"
                  />
                )}

                {/* Attackable tactical crosshair highlight */}
                {attackTarget && (
                  <polygon
                    points={hexPolygonPoints(x, y, HEX_SIZE - 3)}
                    fill="#ef4444"
                    fillOpacity="0.28"
                    stroke="#f87171"
                    strokeWidth="3"
                    pointerEvents="none"
                  />
                )}

                {/* Selected hex ring */}
                {isSelected && (
                  <polygon
                    points={hexPolygonPoints(x, y, HEX_SIZE - 2)}
                    fill="none"
                    stroke="#fef08a"
                    strokeWidth="3.2"
                    pointerEvents="none"
                  />
                )}
              </g>
            );
          })}

          {/* Layer 2: Contiguous Colored Empire Borders */}
          <g pointerEvents="none">
            {borderSegments.map((seg) => {
              const style = FACTION_BORDER_STYLE[seg.owner];
              return (
                <g key={seg.key}>
                  <line
                    x1={seg.x1}
                    y1={seg.y1}
                    x2={seg.x2}
                    y2={seg.y2}
                    stroke={style.outer}
                    strokeWidth="5"
                    strokeLinecap="round"
                  />
                  <line
                    x1={seg.x1}
                    y1={seg.y1}
                    x2={seg.x2}
                    y2={seg.y2}
                    stroke={style.inner}
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </g>
              );
            })}
          </g>

          {/* Layer 3: Cities */}
          {state.cities.map((city) => {
            const tile = tileLookup.get(hexKey(city.q, city.r));
            if (!tile || tile.visibility === 'unexplored') return null;
            const { x, y } = axialToPixel(city.q, city.r, HEX_SIZE);
            const isPlayer = city.owner === state.playerFaction;
            const plateBg = isPlayer ? '#1e3a5f' : '#7f1d1d';
            const accent = isPlayer ? '#d4af37' : '#f59e0b';
            const prodName = PRODUCTION_MAP[city.currentProduction].name;

            return (
              <g
                key={city.id}
                onClick={() => onClickTile(tile)}
                className="cursor-pointer"
              >
                {/* Keep walls silhouette */}
                <g transform={`translate(${x}, ${y + 3})`} pointerEvents="none">
                  <rect
                    x="-13"
                    y="-8"
                    width="26"
                    height="16"
                    rx="2"
                    fill={plateBg}
                    stroke={accent}
                    strokeWidth="1.6"
                  />
                  <rect x="-11" y="-12" width="5" height="5" fill={accent} />
                  <rect x="-2.5" y="-13" width="5" height="6" fill={accent} />
                  <rect x="6" y="-12" width="5" height="5" fill={accent} />
                </g>

                {/* City Nameplate Banner */}
                <g transform={`translate(${x}, ${y - 24})`}>
                  <rect
                    x="-46"
                    y="-12"
                    width="92"
                    height="22"
                    rx="5"
                    fill={plateBg}
                    stroke={accent}
                    strokeWidth="1.5"
                  />
                  <circle cx="-35" cy="-1" r="7.5" fill={accent} />
                  <text
                    x="-35"
                    y="-0.5"
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="9.5"
                    fontWeight="800"
                    fill="#111e30"
                  >
                    {city.population}
                  </text>
                  <text
                    x="4"
                    y="-3.5"
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="8.5"
                    fontWeight="700"
                    fill="#f8f4e8"
                  >
                    {city.isCapital ? `★ ${city.name}` : city.name}
                  </text>
                  <text
                    x="4"
                    y="5.5"
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="6.8"
                    fill="#cbd5e1"
                  >
                    {isPlayer ? `⚒ ${prodName}` : `Def ${city.defense}`}
                  </text>
                </g>

                {city.hp < city.maxHp && (
                  <g transform={`translate(${x - 22}, ${y + 18})`} pointerEvents="none">
                    <rect width="44" height="4" rx="2" fill="#0f172a" />
                    <rect
                      width={Math.max(2, (city.hp / city.maxHp) * 44)}
                      height="4"
                      rx="2"
                      fill="#22c55e"
                    />
                  </g>
                )}
              </g>
            );
          })}

          {/* Layer 4: Units */}
          {state.units.map((unit) => {
            const tile = tileLookup.get(hexKey(unit.q, unit.r));
            if (!tile) return null;
            if (unit.owner !== state.playerFaction && tile.visibility !== 'visible') {
              return null;
            }

            const { x, y } = axialToPixel(unit.q, unit.r, HEX_SIZE);
            const hasCity = cityByKey.has(tile.key);
            const ux = hasCity ? x + 16 : x;
            const uy = hasCity ? y + 14 : y + 2;
            const isSelected = unit.id === selectedUnitId;
            const badge = UNIT_BADGE[unit.type];
            const fill =
              unit.owner === 'aurelia'
                ? '#1e3a5f'
                : unit.owner === 'valoria'
                  ? '#991b1b'
                  : '#334155';
            const ring =
              isSelected
                ? '#fef08a'
                : unit.owner === 'aurelia'
                  ? '#d4af37'
                  : unit.owner === 'valoria'
                    ? '#fbbf24'
                    : '#f87171';

            return (
              <g
                key={unit.id}
                transform={`translate(${ux}, ${uy})`}
                onClick={() => onClickTile(tile)}
                className="cursor-pointer"
              >
                <title>
                  {`${UNIT_SPECS[unit.type].name} (${unit.owner}) · HP ${unit.hp}% · Moves ${unit.movesLeft}/${unit.maxMoves}`}
                </title>
                <circle
                  r={isSelected ? 16.5 : 15}
                  fill={fill}
                  stroke={ring}
                  strokeWidth={isSelected ? 3 : 2}
                />
                <text
                  y="-2"
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="12"
                  fill="#fdf8e6"
                >
                  {badge.glyph}
                </text>
                <text
                  y="9"
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="6.5"
                  fontWeight="800"
                  fill="#f5dc82"
                >
                  {badge.short}
                </text>

                {/* Movement-ready pip */}
                {unit.owner === state.playerFaction && unit.movesLeft > 0 && (
                  <circle
                    cx="12"
                    cy="-11"
                    r="4"
                    fill="#22c55e"
                    stroke="#0f172a"
                    strokeWidth="1.2"
                  />
                )}

                {/* Unit HP Bar */}
                <rect x="-13" y="16" width="26" height="3.8" rx="1.8" fill="#0f172a" />
                <rect
                  x="-13"
                  y="16"
                  width={Math.max(2, (unit.hp / unit.maxHp) * 26)}
                  height="3.8"
                  rx="1.8"
                  fill={unit.hp > 60 ? '#22c55e' : unit.hp > 30 ? '#f59e0b' : '#ef4444'}
                />
              </g>
            );
          })}
        </svg>
      </div>

      {/* Bottom quick tip bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#d4af37]/25 bg-[#0e1e33] px-3 py-1.5 text-[11px] text-[#bfd1e8]">
        <span>
          Click a unit to highlight reachable hexes (gold dashed) and enemy combat targets (crimson).
        </span>
        <span className="text-[#f2d06b]">
          Active Units Ready:{' '}
          <strong>
            {
              state.units.filter(
                (u) => u.owner === state.playerFaction && u.movesLeft > 0,
              ).length
            }
          </strong>
          {unitByKey.size > 0 ? ` · Total Forces on Map: ${state.units.length}` : ''}
        </span>
      </div>
    </div>
  );
}
