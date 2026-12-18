import { describe, expect, it, vi } from 'vitest';
import type { NimiAppIntegrationProvider, NimiLocalAppTextTurnEvent } from '@nimiplatform/sdk/app';
import { createScenarioCampaign } from '@/core/presets';
import {
  parseCouncilDirectiveResponse,
  requestCouncilDirective,
  STRATEGY_ADVISOR_MAX_TOKENS,
  STRATEGY_ADVISOR_SLOT_ID,
} from './advisor';
import {
  CAMPAIGNS_GET_STATE_OP,
  CAMPAIGNS_LIST_CHRONICLE_OP,
  dispatchUncivIntegrationOperation,
  serveUncivIntegrationScope,
  UNCIV_INTEGRATION_ID,
  UNCIV_INTEGRATION_OPERATIONS,
} from './campaigns-provider';
import {
  attachPassiveNimiLifecycle,
  NIMI_CONNECTION_REQUIRED_REASON_CODE,
  registerActiveNimiOperation,
  type NimiShellElement,
  type RequireRuntimeFn,
} from './runtime';

function createMockRuntime(events: readonly NimiLocalAppTextTurnEvent[]): {
  requireRuntimeFn: RequireRuntimeFn;
  capturedTurnInput: { current: unknown };
} {
  const capturedTurnInput: { current: unknown } = { current: null };
  const requireRuntimeFn: RequireRuntimeFn = vi.fn(async () => ({
    ok: true,
    scope: {
      signal: new AbortController().signal,
      client: {
        ai: {
          text: {
            streamTurn: async (input: unknown) => {
              capturedTurnInput.current = input;
              async function* gen() {
                for (const ev of events) {
                  yield ev;
                }
              }
              const iter = gen();
              return {
                cancel: async () => undefined,
                [Symbol.asyncIterator]: () => iter,
              };
            },
          },
        },
      },
    },
  })) as unknown as RequireRuntimeFn;

  return { requireRuntimeFn, capturedTurnInput };
}

describe('AI Imperial Council JSON parser & Nimi runtime streaming', () => {
  it('parses fenced JSON directives and normalizes tech/production names flexibly', () => {
    const raw = `Council Report:
\`\`\`json
{
  "councilSummary": "Research Bronze Working after Mining and reinforce with Archers.",
  "recommendedTechId": "Bronze Working",
  "recommendedProduction": "Granary",
  "tacticalSteps": [
    "Farm the Wheat hex adjacent to Aurelia Prime.",
    "Fortify Warrior along the eastern ridge."
  ],
  "chronicleDecree": "By Imperial Seal, Aurelia prioritizes Granaries and bronze arms."
}
\`\`\``;

    const parsed = parseCouncilDirectiveResponse(raw);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.directive.recommendedTechId).toBe('bronze_working');
      expect(parsed.directive.recommendedProduction).toBe('granary');
      expect(parsed.directive.tacticalSteps).toHaveLength(2);
      expect(parsed.directive.chronicleDecree).toContain('Imperial Seal');
    }
  });

  it('rejects malformed or incomplete council JSON responses cleanly', () => {
    expect(parseCouncilDirectiveResponse('plain prose without json').ok).toBe(false);
    expect(parseCouncilDirectiveResponse('{"councilSummary":""}').ok).toBe(false);
    expect(
      parseCouncilDirectiveResponse(
        '{"councilSummary":"Valid","recommendedTechId":"spaceflight","recommendedProduction":"warrior"}',
      ).ok,
    ).toBe(false);
  });

  it('calls requireNimiRuntime with strategy_advisor slot and maxTokens 2048', async () => {
    const payload = JSON.stringify({
      councilSummary: 'Open Pottery -> Writing while training a Warrior.',
      recommendedTechId: 'pottery',
      recommendedProduction: 'warrior',
      tacticalSteps: ['Farm Wheat', 'Scout north'],
      chronicleDecree: 'Decree of Turn 1: Pottery and frontier defense.',
    });

    const { requireRuntimeFn, capturedTurnInput } = createMockRuntime([
      { type: 'delta', text: '```json\n' + payload } as NimiLocalAppTextTurnEvent,
      { type: 'delta', text: '\n```' } as NimiLocalAppTextTurnEvent,
      { type: 'completed' } as NimiLocalAppTextTurnEvent,
    ]);

    const outcome = await requestCouncilDirective({
      prompt: 'Advise my Science + Defense opening.',
      state: createScenarioCampaign('continent_dawn'),
      requireRuntimeFn,
    });

    expect(requireRuntimeFn).toHaveBeenCalledWith(
      expect.objectContaining({
        feature: 'AI Strategy Advisor',
        slotId: STRATEGY_ADVISOR_SLOT_ID,
      }),
    );
    expect(capturedTurnInput.current).toMatchObject({
      selection: { slotId: STRATEGY_ADVISOR_SLOT_ID },
      maxTokens: STRATEGY_ADVISOR_MAX_TOKENS,
    });
    expect(outcome.status).toBe('completed');
    if (outcome.status === 'completed') {
      expect(outcome.directive.recommendedTechId).toBe('pottery');
    }
  });

  it('returns connection-required cleanly when runtime is not connected', async () => {
    const requireRuntimeFn: RequireRuntimeFn = vi.fn(async () => ({
      ok: false,
      reason: 'disconnected',
      reasonCode: NIMI_CONNECTION_REQUIRED_REASON_CODE,
      prompted: true,
    })) as unknown as RequireRuntimeFn;

    const outcome = await requestCouncilDirective({
      prompt: 'Check status',
      state: createScenarioCampaign('continent_dawn'),
      requireRuntimeFn,
    });

    expect(outcome.status).toBe('connection-required');
  });
});

describe('io.github.nimiplatform.unciv.campaigns.v1 integration provider & passive lifecycle', () => {
  it('declares campaigns.get_state and campaigns.list_chronicle with strict read metadata', () => {
    expect(UNCIV_INTEGRATION_ID).toBe('io.github.nimiplatform.unciv.campaigns.v1');
    expect(UNCIV_INTEGRATION_OPERATIONS).toHaveLength(2);
    for (const op of UNCIV_INTEGRATION_OPERATIONS) {
      expect(op.effect).toBe('read');
      expect(op.retryPolicy).toBe('none');
      expect(op.supportsCancel).toBe(false);
    }
    expect(UNCIV_INTEGRATION_OPERATIONS.map((o) => o.name)).toEqual([
      CAMPAIGNS_GET_STATE_OP,
      CAMPAIGNS_LIST_CHRONICLE_OP,
    ]);
  });

  it('dispatches campaigns.get_state and campaigns.list_chronicle and rejects bad input', () => {
    const state = createScenarioCampaign('continent_dawn');
    const store = { readState: () => state };

    const snapshot = dispatchUncivIntegrationOperation(
      store,
      CAMPAIGNS_GET_STATE_OP,
      '{}',
    ) as { turn: number; civilization: string; cityCount: number; yieldsPerTurn: { science: number } };
    expect(snapshot.turn).toBe(1);
    expect(snapshot.civilization).toBe('Aurelia');
    expect(snapshot.cityCount).toBe(1);
    expect(snapshot.yieldsPerTurn.science).toBeGreaterThan(0);

    const chronicle = dispatchUncivIntegrationOperation(
      store,
      CAMPAIGNS_LIST_CHRONICLE_OP,
      JSON.stringify({ search: 'Aurelia', limit: 5 }),
    ) as { totalEntries: number; returnedEntries: number; entries: { title: string }[] };
    expect(chronicle.totalEntries).toBeGreaterThanOrEqual(1);
    expect(chronicle.entries[0].title).toContain('Aurelia');

    expect(() =>
      dispatchUncivIntegrationOperation(store, CAMPAIGNS_LIST_CHRONICLE_OP, '{bad-json'),
    ).toThrow('UNCIV_INVALID_INPUT');
    expect(() =>
      dispatchUncivIntegrationOperation(store, 'campaigns.unknown', '{}'),
    ).toThrow('UNCIV_UNSUPPORTED_OPERATION');
  });

  it('registers, serves poll calls, completes responses, and unregisters on abort', async () => {
    const state = createScenarioCampaign('continent_dawn');
    const controller = new AbortController();
    const completed: { callId: string; resultJson: string; errorCode: string }[] = [];
    let pollCalls = 0;

    const mockProvider: NimiAppIntegrationProvider = {
      registerProvider: vi.fn(async () => ({ targetRef: 'target-unciv-1' })),
      unregisterProvider: vi.fn(async () => undefined),
      pollProvider: vi.fn(async () => {
        pollCalls += 1;
        if (pollCalls === 1) {
          return {
            calls: [
              {
                callId: 'call-1',
                targetRef: 'target-unciv-1',
                operation: CAMPAIGNS_GET_STATE_OP,
                inputJson: '{}',
              },
            ],
          };
        }
        controller.abort();
        return { calls: [] };
      }),
      completeProvider: vi.fn(async (input) => {
        completed.push(input);
      }),
    } as unknown as NimiAppIntegrationProvider;

    await serveUncivIntegrationScope(
      mockProvider,
      { readState: () => state },
      controller.signal,
    );

    expect(mockProvider.registerProvider).toHaveBeenCalledWith(
      expect.objectContaining({ integrationId: UNCIV_INTEGRATION_ID }),
    );
    expect(completed).toHaveLength(1);
    expect(completed[0].errorCode).toBe('');
    expect(JSON.parse(completed[0].resultJson).scenarioId).toBe('continent_dawn');
    expect(mockProvider.unregisterProvider).toHaveBeenCalledWith({
      targetRef: 'target-unciv-1',
    });
  });

  it('aborts active AI operations and triggers transient disconnect callback cleanly', () => {
    const shell = document.createElement('nimi-shell') as NimiShellElement;
    const cancelSpy = vi.fn();
    const transientSpy = vi.fn();

    registerActiveNimiOperation(cancelSpy);
    const detach = attachPassiveNimiLifecycle({
      shell,
      onTransientDisconnect: transientSpy,
    });

    try {
      shell.dispatchEvent(
        new CustomEvent('nimi:scope-change', {
          detail: { scope: null, retained: true, reason: 'transient-disconnect' },
        }),
      );
      expect(cancelSpy).toHaveBeenCalledTimes(1);
      expect(transientSpy).toHaveBeenCalledTimes(1);
    } finally {
      detach();
    }
  });
});
