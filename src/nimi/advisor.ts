import type {
  NimiLocalAppTextMessage,
  NimiLocalAppTextTurnEvent,
  NimiLocalAppTextTurnInput,
} from '@nimiplatform/sdk/app';
import {
  computeEmpireYields,
  factionDisplayName,
  formatYear,
  getResearchableTechs,
  hexDistance,
  PRODUCTION_CATALOG,
  PRODUCTION_MAP,
  TECH_MAP,
  TECH_TREE,
  UNIT_SPECS,
  type CampaignState,
  type CouncilDirective,
  type ProductionItemId,
  type TechId,
} from '@/core/civ';
import {
  isNimiConnectionRequiredResult,
  registerActiveNimiOperation,
  requireNimiRuntime,
  type NimiRequireRuntimeBlockedResult,
  type RequireRuntimeFn,
} from './runtime';

export const STRATEGY_ADVISOR_SLOT_ID = 'strategy_advisor';
export const STRATEGY_ADVISOR_MAX_TOKENS = 2048;

export const SAMPLE_COUNCIL_PROMPT =
  'Review my Turn 1 empire position, recommend the strongest tech & city production order for a Science + Defense opening, and issue a royal decree';

export type AdvisorStreamOutcome =
  | { readonly status: 'completed'; readonly directive: CouncilDirective; readonly rawText: string }
  | { readonly status: 'cancelled'; readonly partialText: string }
  | { readonly status: 'connection-required'; readonly blocked: NimiRequireRuntimeBlockedResult }
  | { readonly status: 'failed'; readonly message: string; readonly partialText: string };

/**
 * Extracts a JSON object from fenced ```json ... ``` blocks or balanced JSON braces.
 */
export function extractJsonObjectFromText(rawText: string): string | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  const fenceRegex = /```(?:json)?\s*([\s\S]*?)```/giu;
  let match: RegExpExecArray | null;
  while ((match = fenceRegex.exec(trimmed)) !== null) {
    const candidate = match[1]?.trim();
    if (candidate && candidate.startsWith('{')) {
      return candidate;
    }
  }

  const start = trimmed.indexOf('{');
  if (start < 0) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < trimmed.length; i += 1) {
    const ch = trimmed[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
    } else if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        return trimmed.slice(start, i + 1).trim();
      }
    }
  }

  const lastBrace = trimmed.lastIndexOf('}');
  if (lastBrace > start) {
    return trimmed.slice(start, lastBrace + 1).trim();
  }
  return null;
}

function normalizeTechId(raw: unknown): TechId | null {
  if (typeof raw !== 'string') return null;
  const slug = raw
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/gu, '_');
  if (slug in TECH_MAP) {
    return slug as TechId;
  }
  for (const node of TECH_TREE) {
    if (
      node.name.toLowerCase() === raw.trim().toLowerCase() ||
      slug.includes(node.id)
    ) {
      return node.id;
    }
  }
  return null;
}

function normalizeProductionId(raw: unknown): ProductionItemId | null {
  if (typeof raw !== 'string') return null;
  const slug = raw
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/gu, '_');
  if (slug in PRODUCTION_MAP) {
    return slug as ProductionItemId;
  }
  for (const item of PRODUCTION_CATALOG) {
    if (
      item.name.toLowerCase() === raw.trim().toLowerCase() ||
      slug.includes(item.id)
    ) {
      return item.id;
    }
  }
  return null;
}

function parseLooseJson(jsonText: string): unknown {
  try {
    return JSON.parse(jsonText);
  } catch {
    const noTrailing = jsonText.replace(/,\s*([}\]])/gu, '$1');
    return JSON.parse(noTrailing);
  }
}

/**
 * Validates and normalizes AI Imperial Council JSON output into a `CouncilDirective`.
 */
export function parseCouncilDirectiveResponse(
  rawText: string,
):
  | { readonly ok: true; readonly directive: CouncilDirective }
  | { readonly ok: false; readonly error: string } {
  const jsonText = extractJsonObjectFromText(rawText);
  if (!jsonText) {
    return {
      ok: false,
      error:
        'Could not locate a structured JSON directive in the Council response. Please convene the Council again.',
    };
  }

  let parsed: unknown;
  try {
    parsed = parseLooseJson(jsonText);
  } catch {
    return {
      ok: false,
      error: 'The Council response contained malformed JSON. Please retry for a valid directive.',
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      error: 'Unexpected Council format: expected a JSON object.',
    };
  }

  const obj = parsed as Record<string, unknown>;
  const councilSummary =
    typeof obj.councilSummary === 'string' && obj.councilSummary.trim()
      ? obj.councilSummary.trim()
      : typeof obj.summary === 'string' && obj.summary.trim()
        ? obj.summary.trim()
        : '';

  if (!councilSummary) {
    return {
      ok: false,
      error: 'The Council directive was missing a `councilSummary`.',
    };
  }

  const recommendedTechId = normalizeTechId(obj.recommendedTechId ?? obj.recommendedTech);
  if (!recommendedTechId) {
    return {
      ok: false,
      error:
        'The Council directive did not specify a valid `recommendedTechId` from the 12-node Unciv Tech Tree.',
    };
  }

  const recommendedProduction = normalizeProductionId(
    obj.recommendedProduction ?? obj.production,
  );
  if (!recommendedProduction) {
    return {
      ok: false,
      error:
        'The Council directive did not specify a valid `recommendedProduction` (e.g., Granary, Library, Barracks, Warrior, Archer, Settler).',
    };
  }

  const tacticalSteps: string[] = [];
  if (Array.isArray(obj.tacticalSteps)) {
    for (const item of obj.tacticalSteps) {
      if (typeof item === 'string' && item.trim()) {
        tacticalSteps.push(item.trim());
      }
    }
  }

  const chronicleDecree =
    typeof obj.chronicleDecree === 'string' && obj.chronicleDecree.trim()
      ? obj.chronicleDecree.trim()
      : `By Imperial Decree: pursue ${TECH_MAP[recommendedTechId].name} and muster ${PRODUCTION_MAP[recommendedProduction].name}.`;

  return {
    ok: true,
    directive: {
      councilSummary,
      recommendedTechId,
      recommendedProduction,
      tacticalSteps:
        tacticalSteps.length > 0
          ? tacticalSteps.slice(0, 6)
          : [
              `Prioritize ${TECH_MAP[recommendedTechId].name} in the Research Council.`,
              `Assign capital production to ${PRODUCTION_MAP[recommendedProduction].name}.`,
            ],
      chronicleDecree,
    },
  };
}

export function summarizeCampaignForCouncil(state: CampaignState): string {
  const yields = computeEmpireYields(state, state.playerFaction);
  const playerCities = state.cities.filter((c) => c.owner === state.playerFaction);
  const playerUnits = state.units.filter((u) => u.owner === state.playerFaction);
  const capital = playerCities.find((c) => c.isCapital) ?? playerCities[0];

  const threats = state.units
    .filter((u) => u.owner !== state.playerFaction)
    .map((u) => {
      const dist = capital ? hexDistance(capital, u) : 99;
      return {
        label: `${factionDisplayName(u.owner)} ${UNIT_SPECS[u.type].name} at (${u.q},${u.r}) HP ${u.hp}% (${dist} hexes from capital)`,
        dist,
      };
    })
    .sort((a, b) => a.dist - b.dist)
    .slice(0, 5);

  const researchable = getResearchableTechs(state)
    .map((t) => `${t.id} (${t.name}, cost ${t.cost})`)
    .join(', ');

  const activeTechLabel = state.activeTechId
    ? `${state.activeTechId} (${state.techProgress[state.activeTechId] ?? 0}/${TECH_MAP[state.activeTechId].cost})`
    : 'None';

  return [
    `Scenario: ${state.scenarioName} | Turn ${state.turn} (${formatYear(state.year)})`,
    `Empire: Aurelia | Treasury: ${state.gold} Gold`,
    `Yields/Turn: +${yields.food} Food, +${yields.production} Prod, +${yields.gold} Gold, +${yields.science} Science`,
    `Unlocked Techs: ${state.unlockedTechs.join(', ') || 'None'}`,
    `Active Research: ${activeTechLabel}`,
    `Immediately Researchable Techs: ${researchable || 'All researched'}`,
    `Cities (${playerCities.length}): ${
      playerCities
        .map(
          (c) =>
            `${c.name} [Pop ${c.population}, Producing ${PRODUCTION_MAP[c.currentProduction].name} ${c.productionProgress}/${PRODUCTION_MAP[c.currentProduction].cost}, Buildings: ${c.buildings.join('/') || 'None'}]`,
        )
        .join('; ') || 'None'
    }`,
    `Units (${playerUnits.length}): ${playerUnits
      .map((u) => `${UNIT_SPECS[u.type].name} at (${u.q},${u.r}) HP ${u.hp}%`)
      .join(', ')}`,
    `Nearby Threats: ${threats.map((t) => t.label).join('; ') || 'None spotted'}`,
  ].join('\n');
}

export function buildStrategyAdvisorMessages(options: {
  readonly prompt: string;
  readonly state: CampaignState;
}): readonly NimiLocalAppTextMessage[] {
  const schemaExample: CouncilDirective = {
    councilSummary:
      'Aurelia Prime sits in a fertile valley with Wheat ready for an immediate Farm and a Barbarian raider lurking north. Open with Pottery into Writing for fast Science while training a Warrior or Archer to shield the frontier.',
    recommendedTechId: 'pottery',
    recommendedProduction: 'warrior',
    tacticalSteps: [
      'Use the Worker on the Wheat tile to construct a Farm immediately for faster population growth.',
      'Advance the Scout along high ground to uncover Valoria borders while avoiding direct Barbarian ambush.',
      'Move the Settler two hexes away from Aurelia Prime to found a second city near Gold or Iron.',
    ],
    chronicleDecree:
      'Imperial Edict of Turn 1: Aurelia shall secure the northern frontier with steel while funding Pottery and scholarly archives.',
  };

  return [
    {
      role: 'system',
      text: [
        'You are the Unciv AI Imperial Council & Strategy Advisor, a master Civ-V 4X grand strategist advising the ruler of Aurelia.',
        'Analyze the live turn dossier and return a concrete, actionable strategic directive.',
        'Allowed `recommendedTechId` values:',
        TECH_TREE.map((t) => t.id).join(', '),
        'Allowed `recommendedProduction` values:',
        PRODUCTION_CATALOG.map((p) => p.id).join(', '),
        'Prefer an immediately researchable technology (or clear next step) and an actionable production item.',
        'Output ONLY a single fenced ```json code block matching this exact schema:',
        JSON.stringify(schemaExample),
      ].join('\n'),
    },
    {
      role: 'user',
      text: [
        '=== LIVE EMPIRE DOSSIER ===',
        summarizeCampaignForCouncil(options.state),
        '',
        '=== RULER QUESTION ===',
        options.prompt.trim(),
      ].join('\n'),
    },
  ];
}

export async function requestCouncilDirective(options: {
  readonly prompt: string;
  readonly state: CampaignState;
  readonly signal?: AbortSignal;
  readonly onDelta?: (delta: string, accumulated: string) => void;
  readonly requireRuntimeFn?: RequireRuntimeFn;
}): Promise<AdvisorStreamOutcome> {
  const requireFn = options.requireRuntimeFn ?? requireNimiRuntime;
  const runtime = await requireFn({
    feature: 'AI Strategy Advisor',
    slotId: STRATEGY_ADVISOR_SLOT_ID,
    ...(options.signal ? { signal: options.signal } : {}),
  });

  if (isNimiConnectionRequiredResult(runtime) || !runtime.ok) {
    return { status: 'connection-required', blocked: runtime };
  }

  const { scope } = runtime;
  if (scope.signal.aborted || options.signal?.aborted) {
    return { status: 'cancelled', partialText: '' };
  }

  let cancelled = false;
  let cancelStreamFn: (() => Promise<void>) | null = null;
  const triggerCancel = () => {
    if (cancelled) return;
    cancelled = true;
    void cancelStreamFn?.().catch(() => undefined);
  };

  const unregister = registerActiveNimiOperation(triggerCancel);
  options.signal?.addEventListener('abort', triggerCancel, { once: true });
  scope.signal.addEventListener('abort', triggerCancel, { once: true });

  let accumulated = '';
  try {
    const turnInput: NimiLocalAppTextTurnInput = {
      selection: { slotId: STRATEGY_ADVISOR_SLOT_ID },
      messages: [
        ...buildStrategyAdvisorMessages({
          prompt: options.prompt,
          state: options.state,
        }),
      ],
      maxTokens: STRATEGY_ADVISOR_MAX_TOKENS,
      temperature: 0.35,
    };

    const stream = await scope.client.ai.text.streamTurn(turnInput);
    cancelStreamFn = () => stream.cancel();

    if (cancelled || scope.signal.aborted || options.signal?.aborted) {
      await stream.cancel().catch(() => undefined);
      return { status: 'cancelled', partialText: accumulated };
    }

    for await (const event of stream as AsyncIterable<NimiLocalAppTextTurnEvent>) {
      if (cancelled || scope.signal.aborted || options.signal?.aborted) {
        await stream.cancel().catch(() => undefined);
        return { status: 'cancelled', partialText: accumulated };
      }

      if (event.type === 'delta' && event.text) {
        accumulated += event.text;
        options.onDelta?.(event.text, accumulated);
      } else if (event.type === 'failed') {
        const hint = event.actionHint ? ` (${event.actionHint})` : '';
        return {
          status: 'failed',
          message: `${event.reasonCode || 'AI Imperial Council failed'}${hint}`,
          partialText: accumulated,
        };
      } else if (event.type === 'completed') {
        break;
      }
    }

    if (cancelled) {
      return { status: 'cancelled', partialText: accumulated };
    }

    const parsed = parseCouncilDirectiveResponse(accumulated);
    if (!parsed.ok) {
      return {
        status: 'failed',
        message: parsed.error,
        partialText: accumulated,
      };
    }

    return {
      status: 'completed',
      directive: parsed.directive,
      rawText: accumulated,
    };
  } catch (error) {
    if (cancelled || scope.signal.aborted || options.signal?.aborted) {
      return { status: 'cancelled', partialText: accumulated };
    }
    return {
      status: 'failed',
      message: error instanceof Error ? error.message : String(error),
      partialText: accumulated,
    };
  } finally {
    unregister();
    options.signal?.removeEventListener('abort', triggerCancel);
    scope.signal.removeEventListener('abort', triggerCancel);
  }
}
