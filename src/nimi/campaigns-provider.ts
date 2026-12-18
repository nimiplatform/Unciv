import {
  getNimiShell,
  requireNimiRuntime,
  waitForNimiShell,
  type NimiAppScope,
  type NimiRequireRuntimeResult,
  type NimiShellElement,
} from '@nimiplatform/app-shell';
import type {
  NimiAppIntegrationProvider,
  NimiIntegrationProviderOperation,
} from '@nimiplatform/sdk/app';
import {
  computeEmpireYields,
  formatYear,
  PRODUCTION_MAP,
  TECH_MAP,
  UNIT_SPECS,
  type CampaignState,
  type ChronicleCategory,
  type Yields,
} from '@/core/civ';
import { loadCampaignState } from '@/core/storage';

export const UNCIV_INTEGRATION_ID = 'io.github.nimiplatform.unciv.campaigns.v1';
export const UNCIV_INTEGRATION_DISPLAY_NAME = 'Unciv · Empire Campaigns';
export const CAMPAIGNS_GET_STATE_OP = 'campaigns.get_state';
export const CAMPAIGNS_LIST_CHRONICLE_OP = 'campaigns.list_chronicle';

export interface CampaignsGetStateOutput {
  readonly scenarioId: string;
  readonly scenarioName: string;
  readonly turn: number;
  readonly yearLabel: string;
  readonly civilization: string;
  readonly treasuryGold: number;
  readonly yieldsPerTurn: Yields;
  readonly activeTechId: string | null;
  readonly activeTechName: string | null;
  readonly unlockedTechs: readonly string[];
  readonly cityCount: number;
  readonly unitCount: number;
  readonly chronicleCount: number;
  readonly cities: readonly {
    readonly id: string;
    readonly name: string;
    readonly population: number;
    readonly currentProduction: string;
    readonly buildings: readonly string[];
  }[];
  readonly units: readonly {
    readonly id: string;
    readonly name: string;
    readonly q: number;
    readonly r: number;
    readonly hp: number;
    readonly movesLeft: number;
  }[];
}

export interface CampaignsListChronicleInput {
  readonly search?: string;
  readonly category?: ChronicleCategory | string;
  readonly limit?: number;
}

export interface CampaignsListChronicleOutput {
  readonly turn: number;
  readonly totalEntries: number;
  readonly returnedEntries: number;
  readonly entries: readonly {
    readonly id: string;
    readonly turn: number;
    readonly category: string;
    readonly title: string;
    readonly detail: string;
  }[];
}

const CAMPAIGNS_GET_STATE_INPUT_SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  properties: {},
});

const CAMPAIGNS_GET_STATE_OUTPUT_SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  properties: {
    scenarioId: { type: 'string' },
    scenarioName: { type: 'string' },
    turn: { type: 'integer' },
    yearLabel: { type: 'string' },
    civilization: { type: 'string' },
    treasuryGold: { type: 'integer' },
    yieldsPerTurn: {
      type: 'object',
      properties: {
        food: { type: 'integer' },
        production: { type: 'integer' },
        gold: { type: 'integer' },
        science: { type: 'integer' },
      },
      required: ['food', 'production', 'gold', 'science'],
    },
    activeTechId: { type: ['string', 'null'] },
    activeTechName: { type: ['string', 'null'] },
    unlockedTechs: { type: 'array', items: { type: 'string' } },
    cityCount: { type: 'integer' },
    unitCount: { type: 'integer' },
    chronicleCount: { type: 'integer' },
    cities: { type: 'array', items: { type: 'object' } },
    units: { type: 'array', items: { type: 'object' } },
  },
  required: [
    'scenarioId',
    'scenarioName',
    'turn',
    'yearLabel',
    'civilization',
    'treasuryGold',
    'yieldsPerTurn',
    'activeTechId',
    'activeTechName',
    'unlockedTechs',
    'cityCount',
    'unitCount',
    'chronicleCount',
    'cities',
    'units',
  ],
});

const CAMPAIGNS_LIST_CHRONICLE_INPUT_SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  properties: {
    search: { type: 'string', maxLength: 128 },
    category: { type: 'string', maxLength: 32 },
    limit: { type: 'integer', minimum: 1, maximum: 100 },
  },
});

const CAMPAIGNS_LIST_CHRONICLE_OUTPUT_SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  properties: {
    turn: { type: 'integer' },
    totalEntries: { type: 'integer' },
    returnedEntries: { type: 'integer' },
    entries: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          turn: { type: 'integer' },
          category: { type: 'string' },
          title: { type: 'string' },
          detail: { type: 'string' },
        },
        required: ['id', 'turn', 'category', 'title', 'detail'],
      },
    },
  },
  required: ['turn', 'totalEntries', 'returnedEntries', 'entries'],
});

export const UNCIV_INTEGRATION_OPERATIONS: readonly NimiIntegrationProviderOperation[] =
  Object.freeze([
    {
      name: CAMPAIGNS_GET_STATE_OP,
      displayName: 'Read current Unciv campaign state',
      description:
        'Return the active Unciv 4X campaign summary including turn number, empire yields, cities, active research, unlocked technologies, and military/civilian units.',
      inputSchemaJson: CAMPAIGNS_GET_STATE_INPUT_SCHEMA,
      outputSchemaJson: CAMPAIGNS_GET_STATE_OUTPUT_SCHEMA,
      effect: 'read',
      supportsCancel: false,
      retryPolicy: 'none',
    },
    {
      name: CAMPAIGNS_LIST_CHRONICLE_OP,
      displayName: 'List Unciv Imperial Chronicle entries',
      description:
        'Return turn-by-turn Imperial Chronicle records covering city foundings, discoveries, battles, improvements, and enacted AI Council decrees.',
      inputSchemaJson: CAMPAIGNS_LIST_CHRONICLE_INPUT_SCHEMA,
      outputSchemaJson: CAMPAIGNS_LIST_CHRONICLE_OUTPUT_SCHEMA,
      effect: 'read',
      supportsCancel: false,
      retryPolicy: 'none',
    },
  ]);

export interface UncivCampaignStoreAdapter {
  readonly readState: () => CampaignState;
}

export function selectCampaignStateSnapshot(
  state: CampaignState,
): CampaignsGetStateOutput {
  const yields = computeEmpireYields(state, state.playerFaction);
  const playerCities = state.cities.filter((c) => c.owner === state.playerFaction);
  const playerUnits = state.units.filter((u) => u.owner === state.playerFaction);

  return {
    scenarioId: state.scenarioId,
    scenarioName: state.scenarioName,
    turn: state.turn,
    yearLabel: formatYear(state.year),
    civilization: 'Aurelia',
    treasuryGold: state.gold,
    yieldsPerTurn: yields,
    activeTechId: state.activeTechId,
    activeTechName: state.activeTechId ? TECH_MAP[state.activeTechId].name : null,
    unlockedTechs: [...state.unlockedTechs],
    cityCount: playerCities.length,
    unitCount: playerUnits.length,
    chronicleCount: state.chronicle.length,
    cities: playerCities.map((c) => ({
      id: c.id,
      name: c.name,
      population: c.population,
      currentProduction: PRODUCTION_MAP[c.currentProduction].name,
      buildings: [...c.buildings],
    })),
    units: playerUnits.map((u) => ({
      id: u.id,
      name: UNIT_SPECS[u.type].name,
      q: u.q,
      r: u.r,
      hp: u.hp,
      movesLeft: u.movesLeft,
    })),
  };
}

export function selectCampaignChronicleSnapshot(
  state: CampaignState,
  filter: CampaignsListChronicleInput = {},
): CampaignsListChronicleOutput {
  const needle = filter.search?.trim().toLowerCase() ?? '';
  const category = filter.category?.trim().toLowerCase() ?? '';
  const limit =
    typeof filter.limit === 'number' && Number.isFinite(filter.limit) && filter.limit > 0
      ? Math.min(100, Math.floor(filter.limit))
      : 50;

  const matched = state.chronicle.filter((entry) => {
    if (category && entry.category.toLowerCase() !== category) return false;
    if (!needle) return true;
    const hay = `${entry.title} ${entry.detail} ${entry.category}`.toLowerCase();
    return hay.includes(needle);
  });

  const sliced = matched.slice(0, limit).map((e) => ({
    id: e.id,
    turn: e.turn,
    category: e.category,
    title: e.title,
    detail: e.detail,
  }));

  return {
    turn: state.turn,
    totalEntries: matched.length,
    returnedEntries: sliced.length,
    entries: sliced,
  };
}

export function dispatchUncivIntegrationOperation(
  store: UncivCampaignStoreAdapter,
  operation: string,
  inputJson: string,
): unknown {
  let parsed: unknown = {};
  if (inputJson && inputJson.trim()) {
    try {
      parsed = JSON.parse(inputJson);
    } catch {
      throw new Error('UNCIV_INVALID_INPUT');
    }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('UNCIV_INVALID_INPUT');
  }
  const obj = parsed as Record<string, unknown>;

  if (operation === CAMPAIGNS_GET_STATE_OP) {
    return selectCampaignStateSnapshot(store.readState());
  }

  if (operation === CAMPAIGNS_LIST_CHRONICLE_OP) {
    return selectCampaignChronicleSnapshot(store.readState(), {
      search: typeof obj.search === 'string' ? obj.search : undefined,
      category: typeof obj.category === 'string' ? obj.category : undefined,
      limit: typeof obj.limit === 'number' ? obj.limit : undefined,
    });
  }

  throw new Error('UNCIV_UNSUPPORTED_OPERATION');
}

/**
 * Resolves the integration provider directly from `scope.client.integration`
 * without importing runtime code from `@nimiplatform/sdk`.
 */
export function resolveUncivIntegrationProvider(
  scope: NimiAppScope,
): NimiAppIntegrationProvider | null {
  const candidate = (
    scope.client as { integration?: Partial<NimiAppIntegrationProvider> }
  ).integration;
  if (
    candidate &&
    typeof candidate.registerProvider === 'function' &&
    typeof candidate.unregisterProvider === 'function' &&
    typeof candidate.pollProvider === 'function' &&
    typeof candidate.completeProvider === 'function'
  ) {
    return candidate as NimiAppIntegrationProvider;
  }
  return null;
}

/**
 * On-demand runtime check helper for integration setup, intentionally omitting `action`
 * because `NimiRequireRuntimeAction` does not declare an integration action.
 */
export async function requireUncivIntegrationRuntime(options: {
  readonly silent?: boolean;
  readonly signal?: AbortSignal;
} = {}): Promise<NimiRequireRuntimeResult> {
  return requireNimiRuntime({
    feature: 'Unciv Campaigns Integration',
    ...(options.silent !== undefined ? { silent: options.silent } : {}),
    ...(options.signal ? { signal: options.signal } : {}),
  });
}

export async function serveUncivIntegrationScope(
  provider: NimiAppIntegrationProvider,
  store: UncivCampaignStoreAdapter,
  signal: AbortSignal,
): Promise<void> {
  const target = await provider.registerProvider({
    integrationId: UNCIV_INTEGRATION_ID,
    displayName: UNCIV_INTEGRATION_DISPLAY_NAME,
    skill:
      'Inspect live Unciv 4X campaign state (turn, yields, cities, tech, units) and list Imperial Chronicle turn records.',
    operations: [...UNCIV_INTEGRATION_OPERATIONS],
  });

  try {
    while (!signal.aborted) {
      let batch;
      try {
        batch = await provider.pollProvider({ waitMs: 25_000 });
      } catch {
        if (signal.aborted) break;
        await new Promise((resolve) => setTimeout(resolve, 1500));
        continue;
      }

      for (const call of batch.calls) {
        if (signal.aborted) return;
        let resultJson = '';
        let errorCode = '';
        try {
          if (call.targetRef !== target.targetRef) {
            throw new Error('UNCIV_TARGET_MISMATCH');
          }
          const payload = dispatchUncivIntegrationOperation(
            store,
            call.operation,
            call.inputJson,
          );
          resultJson = JSON.stringify(payload);
        } catch (cause) {
          resultJson = '';
          errorCode =
            cause instanceof Error && /^UNCIV_[A-Z_]+$/u.test(cause.message)
              ? cause.message
              : 'UNCIV_OPERATION_FAILED';
        }

        if (!signal.aborted) {
          await provider
            .completeProvider({
              callId: call.callId,
              resultJson,
              errorCode,
            })
            .catch(() => undefined);
        }
      }
    }
  } finally {
    await provider
      .unregisterProvider({ targetRef: target.targetRef })
      .catch(() => undefined);
  }
}

/**
 * Passively attaches to `<nimi-shell>` and registers `io.github.nimiplatform.unciv.campaigns.v1`
 * whenever a connected Runtime scope provides `scope.client.integration`.
 */
export function attachUncivIntegrationProvider(
  options: {
    readonly shell?: NimiShellElement | null;
    readonly store?: UncivCampaignStoreAdapter;
  } = {},
): () => void {
  const store: UncivCampaignStoreAdapter = options.store ?? {
    readState: () => loadCampaignState(),
  };

  let disposed = false;
  let activeController: AbortController | null = null;
  let activeScopeRef: NimiAppScope | null = null;
  let boundShell: NimiShellElement | null = null;

  const stopCurrent = (): void => {
    activeController?.abort();
    activeController = null;
    activeScopeRef = null;
  };

  const startForScope = (scope: NimiAppScope | null | undefined): void => {
    if (disposed) return;
    if (!scope || scope.signal.aborted) {
      stopCurrent();
      return;
    }
    if (activeScopeRef === scope) return;
    stopCurrent();

    const provider = resolveUncivIntegrationProvider(scope);
    if (!provider) return;

    const controller = new AbortController();
    activeController = controller;
    activeScopeRef = scope;

    const onScopeAbort = () => controller.abort();
    scope.signal.addEventListener('abort', onScopeAbort, { once: true });

    void serveUncivIntegrationScope(provider, store, controller.signal)
      .catch(() => {
        // Provider unavailable or integration.provide not active on this session.
      })
      .finally(() => {
        scope.signal.removeEventListener('abort', onScopeAbort);
        if (activeController === controller) {
          activeController = null;
          activeScopeRef = null;
        }
      });
  };

  const onScopeChange = (event: Event): void => {
    const detail = (event as CustomEvent<{ scope?: NimiAppScope | null }>).detail;
    startForScope(detail?.scope ?? null);
  };

  const onDisconnected = (): void => {
    stopCurrent();
  };

  const onRevoked = (): void => {
    stopCurrent();
  };

  const bind = (shell: NimiShellElement): void => {
    if (disposed || boundShell === shell) return;
    boundShell = shell;
    shell.addEventListener('nimi:scope-change', onScopeChange);
    shell.addEventListener('nimi:disconnected', onDisconnected);
    shell.addEventListener('nimi:revoked', onRevoked);
    startForScope(shell.scope);
  };

  const immediate = options.shell ?? getNimiShell();
  if (immediate) {
    bind(immediate);
  } else if (typeof document !== 'undefined') {
    void waitForNimiShell({ timeoutMs: 15_000 })
      .then((shell) => bind(shell))
      .catch(() => undefined);
  }

  return () => {
    disposed = true;
    stopCurrent();
    if (boundShell) {
      boundShell.removeEventListener('nimi:scope-change', onScopeChange);
      boundShell.removeEventListener('nimi:disconnected', onDisconnected);
      boundShell.removeEventListener('nimi:revoked', onRevoked);
      boundShell = null;
    }
  };
}
