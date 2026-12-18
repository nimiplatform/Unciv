import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { NimiLocalAppTextTurnEvent } from '@nimiplatform/sdk/app';
import { App } from './App';
import { SAMPLE_COUNCIL_PROMPT } from './nimi/advisor';
import type { RequireRuntimeFn } from './nimi/runtime';

function createStreamingMockRuntime(jsonPayload: string): RequireRuntimeFn {
  return vi.fn(async () => ({
    ok: true,
    scope: {
      signal: new AbortController().signal,
      client: {
        ai: {
          text: {
            streamTurn: async () => {
              const events: NimiLocalAppTextTurnEvent[] = [
                {
                  type: 'delta',
                  text: '```json\n' + jsonPayload + '\n```',
                } as NimiLocalAppTextTurnEvent,
                { type: 'completed' } as NimiLocalAppTextTurnEvent,
              ];
              async function* gen() {
                for (const ev of events) yield ev;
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
}

describe('Unciv UI workspace, AI Imperial Council enact flow, and transient disconnect retention', () => {
  it('opens immediately local-first with playable hex map, Turn 1, and zero intrusive model pills', () => {
    const { container } = render(<App />);

    expect(screen.getByTestId('civ-hex-map')).toBeInTheDocument();
    expect(screen.getByTestId('civ-turn-count')).toHaveTextContent('1');
    expect(screen.getByTestId('civ-chronicle-count')).toHaveTextContent('1');
    expect(screen.queryByTestId('civ-ai-drawer')).not.toBeInTheDocument();
    // `<nimi-model-pill>` must NOT exist anywhere outside the on-demand AI drawer
    expect(container.querySelector('nimi-model-pill')).toBeNull();
  });

  it('advances turns via civ-next-turn-btn and switches research inside the 12-node Tech Tree', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByTestId('civ-next-turn-btn'));
    expect(screen.getByTestId('civ-turn-count')).toHaveTextContent('2');

    await user.click(screen.getByTestId('civ-open-tech-btn'));
    expect(screen.getByTestId('civ-tech-modal')).toBeInTheDocument();
    await user.click(screen.getByTestId('civ-tech-archery'));
    expect(screen.getByTestId('civ-open-tech-btn')).toHaveTextContent('Archery');
  });

  it('convenes AI Imperial Council, enacts Council Directive, and increments civ-chronicle-count', async () => {
    const user = userEvent.setup();
    const mockRuntime = createStreamingMockRuntime(
      JSON.stringify({
        councilSummary:
          'Prioritize Archery for frontier defense and train a Settler to expand along the gold hills.',
        recommendedTechId: 'archery',
        recommendedProduction: 'settler',
        tacticalSteps: [
          'Build a Farm on the Wheat tile with the Worker.',
          'Hold the ridge with the Warrior until Archers deploy.',
        ],
        chronicleDecree:
          'Royal Edict of Turn 1: Aurelia shall master Archery and settle the gold hills.',
      }),
    );

    const { container } = render(<App requireRuntimeFn={mockRuntime} />);

    expect(screen.getByTestId('civ-chronicle-count')).toHaveTextContent('1');

    // Open on-demand AI Imperial Council drawer
    await user.click(screen.getByTestId('civ-open-ai-btn'));
    expect(screen.getByTestId('civ-ai-drawer')).toBeInTheDocument();
    expect(
      container.querySelector('nimi-model-pill[slot-id="strategy_advisor"]'),
    ).not.toBeNull();

    // Load sample prompt and convene Council
    await user.click(screen.getByTestId('civ-ai-sample-btn'));
    expect(screen.getByTestId('civ-ai-input')).toHaveValue(SAMPLE_COUNCIL_PROMPT);

    await user.click(screen.getByTestId('civ-ai-generate-btn'));

    const applyBtn = await screen.findByTestId('civ-ai-apply-btn');
    await user.click(applyBtn);

    // Enacting switches active research to Archery and increments Chronicle count 1 -> 2
    await waitFor(() => {
      expect(screen.getByTestId('civ-chronicle-count')).toHaveTextContent('2');
    });
    expect(screen.getByTestId('civ-open-tech-btn')).toHaveTextContent('Archery');
  });

  it('displays civ-ai-error cleanly when AI output cannot be parsed', async () => {
    const user = userEvent.setup();
    const badRuntime = createStreamingMockRuntime('completely unformatted non-json reply');

    render(<App requireRuntimeFn={badRuntime} />);
    await user.click(screen.getByTestId('civ-open-ai-btn'));
    await user.click(screen.getByTestId('civ-ai-sample-btn'));
    await user.click(screen.getByTestId('civ-ai-generate-btn'));

    expect(await screen.findByTestId('civ-ai-error')).toBeInTheDocument();
  });

  it('retains local campaign map, turn, and chronicle across nimi:scope-change transient disconnect', () => {
    const shell = document.createElement('nimi-shell');
    document.body.appendChild(shell);

    try {
      render(<App />);
      expect(screen.getByTestId('civ-turn-count')).toHaveTextContent('1');

      // Advance to Turn 2 locally
      fireEvent.click(screen.getByTestId('civ-next-turn-btn'));
      expect(screen.getByTestId('civ-turn-count')).toHaveTextContent('2');
      const chronicleBeforeDisconnect =
        screen.getByTestId('civ-chronicle-count').textContent ?? '';

      // Simulate transient disconnect from sibling <nimi-shell>
      shell.dispatchEvent(
        new CustomEvent('nimi:scope-change', {
          detail: { scope: null, retained: true, reason: 'transient-disconnect' },
        }),
      );

      // Local campaign turn, map, and chronicle remain intact
      expect(screen.getByTestId('civ-turn-count')).toHaveTextContent('2');
      expect(screen.getByTestId('civ-hex-map')).toBeInTheDocument();
      expect(screen.getByTestId('civ-chronicle-count')).toHaveTextContent(
        chronicleBeforeDisconnect,
      );
    } finally {
      shell.remove();
    }
  });
});
