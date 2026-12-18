import { useRef } from 'react';
import {
  BookOpen,
  Coins,
  Crown,
  Download,
  FastForward,
  FlaskConical,
  Hammer,
  Moon,
  ScrollText,
  Sparkles,
  Sun,
  Upload,
  Wheat,
} from 'lucide-react';
import {
  computeEmpireYields,
  formatYear,
  TECH_MAP,
  type CampaignState,
  type ScenarioId,
} from '@/core/civ';
import { SCENARIO_DESCRIPTORS } from '@/core/presets';
import { UncivLogo } from './UncivLogo';

interface TopResourceBarProps {
  readonly state: CampaignState;
  readonly theme: 'auto' | 'light' | 'dark';
  readonly onToggleTheme: () => void;
  readonly onSwitchScenario: (scenarioId: ScenarioId) => void;
  readonly onOpenTechTree: () => void;
  readonly onOpenAiCouncil: () => void;
  readonly onNextTurn: () => void;
  readonly onExportJson: () => void;
  readonly onImportJson: (raw: string) => void;
}

export function TopResourceBar({
  state,
  theme,
  onToggleTheme,
  onSwitchScenario,
  onOpenTechTree,
  onOpenAiCouncil,
  onNextTurn,
  onExportJson,
  onImportJson,
}: TopResourceBarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const yields = computeEmpireYields(state, state.playerFaction);
  const activeTech = state.activeTechId ? TECH_MAP[state.activeTechId] : null;
  const activeTechProg = state.activeTechId
    ? state.techProgress[state.activeTechId] ?? 0
    : 0;
  const techTurnsLeft =
    activeTech && yields.science > 0
      ? Math.max(1, Math.ceil((activeTech.cost - activeTechProg) / yields.science))
      : null;

  return (
    <header className="civ-topbar flex flex-wrap items-center justify-between gap-2 px-3 py-2 select-none">
      {/* Brand + Scenario switcher */}
      <div className="flex items-center gap-2.5">
        <div className="flex items-center gap-2">
          <UncivLogo className="h-8 w-8 shrink-0" />
          <div className="leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-extrabold tracking-wide text-[#f7e7ae]">
                UNCIV
              </span>
              <span className="rounded border border-[#d4af37]/40 bg-[#0f2238]/70 px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-[#d4af37] uppercase">
                Aurelia
              </span>
            </div>
            <div className="text-[10px] text-[#bfd1e8]">
              {formatYear(state.year)} · Turn{' '}
              <strong
                data-testid="civ-turn-count"
                className="font-bold text-[#f7e7ae]"
              >
                {state.turn}
              </strong>
            </div>
          </div>
        </div>

        <select
          aria-label="Campaign Scenario"
          value={state.scenarioId}
          onChange={(e) => onSwitchScenario(e.target.value as ScenarioId)}
          className="rounded-md border border-[#d4af37]/40 bg-[#102238] px-2 py-1 text-xs font-medium text-[#f5efe0] focus:border-[#d4af37] focus:outline-none"
        >
          {SCENARIO_DESCRIPTORS.map((sc) => (
            <option key={sc.id} value={sc.id}>
              {sc.name} ({sc.difficulty})
            </option>
          ))}
        </select>
      </div>

      {/* Imperial Yields Ribbon */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <div
          title="Empire Science per turn"
          className="flex items-center gap-1 rounded-md border border-sky-400/30 bg-[#0e2036]/80 px-2 py-1 font-semibold text-sky-300"
        >
          <FlaskConical className="h-3.5 w-3.5" />
          <span>+{yields.science}</span>
        </div>

        <div
          title="Imperial Treasury and Gold per turn"
          className="flex items-center gap-1 rounded-md border border-[#d4af37]/40 bg-[#0e2036]/80 px-2 py-1 font-semibold text-[#f2d06b]"
        >
          <Coins className="h-3.5 w-3.5" />
          <span>
            {state.gold} <span className="text-[11px] opacity-85">(+{yields.gold})</span>
          </span>
        </div>

        <div
          title="Net Food per turn across Aurelia cities"
          className="flex items-center gap-1 rounded-md border border-emerald-400/30 bg-[#0e2036]/80 px-2 py-1 font-semibold text-emerald-300"
        >
          <Wheat className="h-3.5 w-3.5" />
          <span>+{yields.food}</span>
        </div>

        <div
          title="Total Production per turn across Aurelia cities"
          className="flex items-center gap-1 rounded-md border border-amber-400/30 bg-[#0e2036]/80 px-2 py-1 font-semibold text-amber-300"
        >
          <Hammer className="h-3.5 w-3.5" />
          <span>+{yields.production}</span>
        </div>

        {/* Active Tech Button */}
        <button
          type="button"
          onClick={onOpenTechTree}
          data-testid="civ-open-tech-btn"
          className="civ-cobalt-btn inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold"
          title="Open 12-node Technology Tree"
        >
          <BookOpen className="h-3.5 w-3.5 text-sky-300" />
          <span>
            {activeTech ? (
              <>
                {activeTech.name}{' '}
                <span className="text-[11px] text-sky-200">
                  ({activeTechProg}/{activeTech.cost}
                  {techTurnsLeft ? ` · ${techTurnsLeft}t` : ''})
                </span>
              </>
            ) : (
              'All Techs Mastered'
            )}
          </span>
        </button>

        <div
          title="Imperial Chronicle entries"
          className="flex items-center gap-1 rounded-md border border-[#d4af37]/30 bg-[#0e2036]/80 px-2 py-1 text-xs text-[#e8dec3]"
        >
          <ScrollText className="h-3.5 w-3.5 text-[#d4af37]" />
          <span className="text-[11px] opacity-80">Chronicle</span>
          <strong
            data-testid="civ-chronicle-count"
            className="font-bold text-[#f7e7ae]"
          >
            {state.chronicle.length}
          </strong>
        </div>
      </div>

      {/* Actions: Save/Load, Theme, Imperial Council (on-demand AI), Next Turn */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onExportJson}
          className="civ-cobalt-btn inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium"
          title="Export campaign JSON"
          aria-label="Export campaign JSON"
        >
          <Download className="h-3.5 w-3.5" />
          <span className="hidden xl:inline">Save</span>
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="civ-cobalt-btn inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium"
          title="Import campaign JSON"
          aria-label="Import campaign JSON"
        >
          <Upload className="h-3.5 w-3.5" />
          <span className="hidden xl:inline">Load</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,.unciv.json,application/json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result === 'string') {
                onImportJson(reader.result);
              }
            };
            reader.readAsText(file);
            e.target.value = '';
          }}
        />

        <button
          type="button"
          onClick={onToggleTheme}
          className="civ-cobalt-btn inline-flex items-center justify-center rounded-md p-1.5"
          title={`Surface theme: ${theme} (click to toggle)`}
          aria-label="Toggle color theme"
        >
          {theme === 'dark' ? (
            <Sun className="h-3.5 w-3.5 text-[#f2d06b]" />
          ) : (
            <Moon className="h-3.5 w-3.5 text-[#dbeafe]" />
          )}
        </button>

        <button
          type="button"
          onClick={onOpenAiCouncil}
          data-testid="civ-open-ai-btn"
          className="civ-cobalt-btn inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold text-[#f7e7ae]"
        >
          <Sparkles className="h-3.5 w-3.5 text-[#d4af37]" />
          <span>Imperial Council</span>
        </button>

        <button
          type="button"
          onClick={onNextTurn}
          data-testid="civ-next-turn-btn"
          className="civ-gold-btn inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-extrabold tracking-wide uppercase"
        >
          <Crown className="h-3.5 w-3.5" />
          <span>Next Turn</span>
          <FastForward className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
}
