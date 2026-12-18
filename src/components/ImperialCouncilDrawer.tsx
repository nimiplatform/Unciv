import { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Crown,
  Loader2,
  ScrollText,
  Sparkles,
  Square,
  Wand2,
  X,
} from 'lucide-react';
import {
  computeEmpireYields,
  PRODUCTION_MAP,
  TECH_MAP,
  type CampaignState,
  type CouncilDirective,
} from '@/core/civ';
import {
  requestCouncilDirective,
  SAMPLE_COUNCIL_PROMPT,
  STRATEGY_ADVISOR_SLOT_ID,
} from '@/nimi/advisor';
import type { RequireRuntimeFn } from '@/nimi/runtime';

interface ImperialCouncilDrawerProps {
  readonly open: boolean;
  readonly state: CampaignState;
  readonly onClose: () => void;
  readonly onEnactDirective: (directive: CouncilDirective) => string;
  readonly requireRuntimeFn?: RequireRuntimeFn;
}

export function ImperialCouncilDrawer({
  open,
  state,
  onClose,
  onEnactDirective,
  requireRuntimeFn,
}: ImperialCouncilDrawerProps) {
  const [prompt, setPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [streamPreview, setStreamPreview] = useState('');
  const [directive, setDirective] = useState<CouncilDirective | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [enactedNotice, setEnactedNotice] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  if (!open) return null;

  const yields = computeEmpireYields(state, state.playerFaction);
  const activeTechName = state.activeTechId
    ? TECH_MAP[state.activeTechId].name
    : 'All Mastered';
  const playerCities = state.cities.filter((c) => c.owner === state.playerFaction);

  const handleUseSample = () => {
    setPrompt(SAMPLE_COUNCIL_PROMPT);
    setErrorMessage(null);
    setEnactedNotice(null);
  };

  const handleGenerate = async () => {
    const trimmed = prompt.trim();
    if (!trimmed || isGenerating) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsGenerating(true);
    setErrorMessage(null);
    setEnactedNotice(null);
    setStreamPreview('');
    setDirective(null);

    try {
      const outcome = await requestCouncilDirective({
        prompt: trimmed,
        state,
        signal: controller.signal,
        requireRuntimeFn,
        onDelta: (_delta, accumulated) => {
          setStreamPreview(accumulated);
        },
      });

      if (outcome.status === 'completed') {
        setDirective(outcome.directive);
      } else if (outcome.status === 'connection-required') {
        // `<nimi-shell>` opens its own contextual connection drawer automatically.
        setErrorMessage(null);
      } else if (outcome.status === 'failed') {
        setErrorMessage(outcome.message);
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setIsGenerating(false);
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsGenerating(false);
  };

  const handleEnact = () => {
    if (!directive) return;
    const confirmation = onEnactDirective(directive);
    setEnactedNotice(confirmation);
  };

  return (
    <div
      role="dialog"
      aria-label="AI Imperial Council & Strategy Advisor"
      data-testid="civ-ai-drawer"
      className="fixed inset-y-0 right-0 z-40 flex w-full max-w-md flex-col border-l-2 border-[#d4af37]/60 bg-[var(--civ-surface)] shadow-2xl"
    >
      {/* Header */}
      <div className="civ-topbar flex items-center justify-between gap-2 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#d4af37]/70 bg-[#142b47] text-[#d4af37]">
            <Crown className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-extrabold tracking-wide text-[#f7e7ae]">
              AI Imperial Council
            </h2>
            <p className="text-[11px] text-[#bfd1e8]">
              Grand Strategy, Tech Path &amp; Frontier Defense Advisor
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            handleCancel();
            onClose();
          }}
          className="rounded-md p-1.5 text-[#dbeafe] hover:bg-white/15"
          aria-label="Close AI Imperial Council"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Model pill lives strictly inside the on-demand AI Council drawer */}
      <div className="flex items-center justify-between gap-2 border-b border-[var(--civ-border)] bg-[var(--civ-surface-subtle)] px-4 py-2">
        <span className="text-[11px] font-semibold text-[var(--civ-text-muted)]">
          Advisor model slot
        </span>
        <nimi-model-pill slot-id={STRATEGY_ADVISOR_SLOT_ID}></nimi-model-pill>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {/* Live Empire Dossier Summary */}
        <div className="rounded-lg border border-[var(--civ-border)] bg-[var(--civ-surface-subtle)] p-2.5 text-[11px] text-[var(--civ-text-muted)]">
          <div className="mb-1 flex items-center justify-between font-bold text-[var(--civ-text)]">
            <span>
              Turn {state.turn} · {state.scenarioName}
            </span>
            <span className="text-[#a6821c] dark:text-[#f3d673]">
              {playerCities.length} {playerCities.length === 1 ? 'City' : 'Cities'}
            </span>
          </div>
          <div>
            Yields: +{yields.food} Food · +{yields.production} Prod · +{yields.gold} Gold · +
            {yields.science} Sci · Research: <strong>{activeTechName}</strong>
          </div>
        </div>

        {/* Prompt form */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="civ-ai-prompt-input"
              className="text-xs font-bold text-[var(--civ-text)]"
            >
              Strategic Briefing Question
            </label>
            <button
              type="button"
              onClick={handleUseSample}
              data-testid="civ-ai-sample-btn"
              className="inline-flex items-center gap-1 rounded-md border border-[#d4af37]/60 bg-[#1e3a5f]/10 px-2 py-1 text-[11px] font-semibold text-[#1e3a5f] hover:bg-[#1e3a5f]/20 dark:text-[#f3d673]"
            >
              <Wand2 className="h-3 w-3" />
              Sample Turn 1 Brief
            </button>
          </div>

          <textarea
            id="civ-ai-prompt-input"
            data-testid="civ-ai-input"
            rows={4}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask the Council for tech order, city production, frontier defense, or expansion strategy..."
            className="civ-input w-full resize-y p-2.5 text-xs leading-relaxed"
          />

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleGenerate()}
              disabled={!prompt.trim() || isGenerating}
              data-testid="civ-ai-generate-btn"
              className="civ-gold-btn inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-extrabold disabled:opacity-45"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Convening Council…
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  Convene Imperial Council
                </>
              )}
            </button>

            {isGenerating && (
              <button
                type="button"
                onClick={handleCancel}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--civ-border-strong)] px-3 py-2 text-xs font-semibold text-[var(--civ-text-muted)] hover:bg-[var(--civ-surface-subtle)]"
              >
                <Square className="h-3 w-3" />
                Stop
              </button>
            )}
          </div>

          <p className="text-[11px] text-[var(--civ-text-soft)]">
            Advice is generated by your selected Nimi model from your live turn state. Review before enacting.
          </p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            data-testid="civ-ai-error"
            className="flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {enactedNotice && (
          <div className="flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{enactedNotice}</span>
          </div>
        )}

        {isGenerating && streamPreview && !directive && (
          <div className="rounded-lg border border-[var(--civ-border)] bg-[var(--civ-surface-subtle)] p-3">
            <div className="mb-1 text-[11px] font-semibold text-[var(--civ-text-soft)]">
              Drafting Imperial Council directive…
            </div>
            <pre className="max-h-40 overflow-auto font-mono text-[11px] whitespace-pre-wrap text-[var(--civ-text-muted)]">
              {streamPreview.slice(-900)}
            </pre>
          </div>
        )}

        {directive && (
          <div className="space-y-3 rounded-xl border-2 border-[#d4af37]/55 bg-[var(--civ-surface-subtle)] p-3.5">
            <div className="text-xs font-extrabold tracking-wide text-[#1e3a5f] uppercase dark:text-[#f3d673]">
              Imperial Council Recommendation
            </div>

            <p className="text-xs leading-relaxed text-[var(--civ-text)]">
              {directive.councilSummary}
            </p>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg border border-[var(--civ-border)] bg-[var(--civ-surface)] p-2">
                <div className="text-[10px] font-bold text-[var(--civ-text-soft)] uppercase">
                  Recommended Tech
                </div>
                <div className="mt-0.5 font-bold text-sky-700 dark:text-sky-300">
                  {TECH_MAP[directive.recommendedTechId].name}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--civ-border)] bg-[var(--civ-surface)] p-2">
                <div className="text-[10px] font-bold text-[var(--civ-text-soft)] uppercase">
                  Recommended Queue
                </div>
                <div className="mt-0.5 font-bold text-amber-700 dark:text-amber-300">
                  {PRODUCTION_MAP[directive.recommendedProduction].name}
                </div>
              </div>
            </div>

            {directive.tacticalSteps.length > 0 && (
              <div className="space-y-1">
                <div className="text-[10px] font-bold tracking-wider text-[var(--civ-text-soft)] uppercase">
                  Tactical Orders
                </div>
                <ul className="list-disc space-y-1 pl-4 text-xs text-[var(--civ-text-muted)]">
                  {directive.tacticalSteps.map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="rounded-lg border border-[#d4af37]/40 bg-[#1e3a5f]/10 p-2.5 text-xs">
              <div className="mb-0.5 flex items-center gap-1 text-[10px] font-bold text-[#a6821c] uppercase dark:text-[#f3d673]">
                <ScrollText className="h-3 w-3" />
                Royal Decree
              </div>
              <p className="italic text-[var(--civ-text)]">
                &ldquo;{directive.chronicleDecree}&rdquo;
              </p>
            </div>

            <button
              type="button"
              onClick={handleEnact}
              data-testid="civ-ai-apply-btn"
              className="civ-gold-btn inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-extrabold"
            >
              <Crown className="h-4 w-4" />
              Enact Council Directive
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
