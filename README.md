> **Independent Nimi adaptation** of [yairm210/Unciv](https://github.com/yairm210/Unciv)
>
> Nimi maintains this unofficial fork. No upstream endorsement is implied. [Report issues with this version to Nimi](https://github.com/nimiplatform/nimi/issues).
>
> Upstream maintainers are welcome to take over the integration. We honor requests to remove it even when the license allows continued use. [Adaptation policy](https://github.com/nimiplatform/nimi/blob/main/OPEN_SOURCE_ADAPTATIONS.md) · [ecosystem@nimi.ai](mailto:ecosystem@nimi.ai)

# Unciv (Nimi App Adaptation)

Local-first turn-based 4X hex-grid grand strategy game inspired by Civ V, adapted for the Nimi v2 non-intrusive product contract (`managed-web` + `web`).

## Upstream Provenance

- **Upstream project**: [yairm210/Unciv](https://github.com/yairm210/Unciv)
- **Baseline commit**: `bf3fe83` (v5.0.7)
- **License**: Mozilla Public License 2.0 (`MPL-2.0`, preserved in `LICENSE`)

## Features

- **Playable 4X Hex Engine (`src/core/civ.ts`)**: Axial hex coordinates `(q, r)`, 7 terrain types, 4 strategic/luxury resources, dynamic Fog of War, colored empire borders, 5 unit types (`Warrior`, `Scout`, `Archer`, `Settler`, `Worker`), tile improvements (`Farm`, `Mine`), tactical melee/ranged combat, city founding & production queues, 12-node interactive Technology Tree, rival AI (*Valoria*) & Barbarian turns, Imperial Chronicle, and 3 playable scenarios (*Continent Dawn*, *Archipelago Trade*, *Borderlands Skirmish*).
- **Nimi v2 Non-Intrusive Integration (`src/nimi/`)**:
  - Sibling `<nimi-shell app-id="io.github.nimiplatform.unciv"></nimi-shell>` with `access_mode: guest-preview` and `surface_tone: auto`.
  - On-demand **AI Imperial Council & Strategy Advisor** drawer (`strategy_advisor` text slot) with 1-click **Enact Council Directive**.
  - Cross-app integration provider `io.github.nimiplatform.unciv.campaigns.v1` (`campaigns.get_state`, `campaigns.list_chronicle`).

## Local Development & Verification

```bash
pnpm install
pnpm exec nimi-app sync
pnpm run dev:web        # http://127.0.0.1:4517
pnpm exec tsc --noEmit
pnpm test
pnpm run build
pnpm run build:web
pnpm exec nimi-app check --json
pnpm exec nimi-app pack --target desktop-universal --json
```
