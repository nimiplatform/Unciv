import { CheckCircle2, FlaskConical, Lock, Sparkles, X } from 'lucide-react';
import {
  computeEmpireYields,
  isTechResearchable,
  TECH_MAP,
  TECH_TREE,
  type CampaignState,
  type TechId,
} from '@/core/civ';

interface TechTreeModalProps {
  readonly open: boolean;
  readonly state: CampaignState;
  readonly onSelectTech: (techId: TechId) => void;
  readonly onClose: () => void;
}

const TIER_LABELS: readonly string[] = [
  'Tier 0 · Foundations',
  'Tier 1 · Ancient Craft',
  'Tier 2 · Classical Dawn',
  'Tier 3 · High Antiquity',
  'Tier 4 · Imperial Mastery',
];

export function TechTreeModal({
  open,
  state,
  onSelectTech,
  onClose,
}: TechTreeModalProps) {
  if (!open) return null;

  const yields = computeEmpireYields(state, state.playerFaction);
  const tiers = [0, 1, 2, 3, 4];

  return (
    <div
      role="dialog"
      aria-label="Unciv 12-Node Technology Tree"
      data-testid="civ-tech-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
    >
      <div className="flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border-2 border-[#d4af37]/60 bg-[var(--civ-surface)] shadow-2xl">
        <div className="civ-topbar flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <FlaskConical className="h-5 w-5 text-[#d4af37]" />
            <div>
              <h2 className="text-sm font-extrabold tracking-wide text-[#f7e7ae] uppercase">
                Technology Tree (12 Disciplines)
              </h2>
              <p className="text-[11px] text-[#bfd1e8]">
                Empire Output: +{yields.science} Science/turn · Unlocked{' '}
                {state.unlockedTechs.length}/{TECH_TREE.length}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Technology Tree"
            className="rounded-md p-1.5 text-[#dbeafe] hover:bg-white/15"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-auto p-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
            {tiers.map((tier) => {
              const nodes = TECH_TREE.filter((t) => t.tier === tier);
              return (
                <div key={tier} className="space-y-2.5">
                  <div className="rounded-md border border-[var(--civ-border)] bg-[var(--civ-surface-subtle)] px-2 py-1 text-center text-[10px] font-extrabold tracking-wider text-[var(--civ-text-soft)] uppercase">
                    {TIER_LABELS[tier]}
                  </div>
                  {nodes.map((node) => {
                    const unlocked = state.unlockedTechs.includes(node.id);
                    const active = state.activeTechId === node.id;
                    const available = isTechResearchable(state, node.id);
                    const progress = state.techProgress[node.id] ?? 0;
                    const pct = unlocked
                      ? 100
                      : Math.min(100, Math.round((progress / node.cost) * 100));

                    return (
                      <button
                        key={node.id}
                        type="button"
                        data-testid={`civ-tech-${node.id}`}
                        disabled={unlocked || !available}
                        onClick={() => onSelectTech(node.id)}
                        className={`flex w-full flex-col rounded-lg border p-2.5 text-left transition ${
                          unlocked
                            ? 'border-emerald-500/50 bg-emerald-500/10'
                            : active
                              ? 'border-[#d4af37] bg-[#1e3a5f] text-[#f8f4e8] shadow-md'
                              : available
                                ? 'border-[var(--civ-border-strong)] bg-[var(--civ-surface-subtle)] hover:border-[#d4af37]'
                                : 'border-[var(--civ-border)] bg-[var(--civ-surface-subtle)]/50 opacity-60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold">{node.name}</span>
                          {unlocked ? (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                          ) : active ? (
                            <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#d4af37]" />
                          ) : !available ? (
                            <Lock className="h-3.5 w-3.5 shrink-0 opacity-60" />
                          ) : null}
                        </div>

                        <div className="mt-1 text-[10px] opacity-85">
                          {node.summary}
                        </div>

                        <div className="mt-2 flex flex-wrap gap-1">
                          {node.unlocks.map((u) => (
                            <span
                              key={u}
                              className={`rounded px-1.5 py-0.5 text-[9.5px] font-semibold ${
                                active
                                  ? 'bg-[#d4af37]/25 text-[#f7e7ae]'
                                  : 'bg-[#1e3a5f]/15 text-[#1e3a5f] dark:bg-[#d4af37]/15 dark:text-[#f3d673]'
                              }`}
                            >
                              {u}
                            </span>
                          ))}
                        </div>

                        {node.prereqs.length > 0 && (
                          <div className="mt-1.5 text-[10px] opacity-70">
                            Requires: {node.prereqs.map((p) => TECH_MAP[p].name).join(' + ')}
                          </div>
                        )}

                        <div className="mt-2 space-y-0.5">
                          <div className="flex justify-between text-[10px] font-semibold opacity-80">
                            <span>
                              {unlocked ? 'Researched' : active ? 'Researching' : available ? 'Available' : 'Locked'}
                            </span>
                            <span>
                              {unlocked ? node.cost : progress}/{node.cost} Sci
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/20">
                            <div
                              className={`h-full ${
                                unlocked ? 'bg-emerald-500' : 'bg-[#d4af37]'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
