import { isValidCampaignState, type CampaignState } from './civ';
import { createScenarioCampaign } from './presets';

export const CAMPAIGN_STORAGE_KEY = 'unciv.nimi.campaign.v1';

export function loadCampaignState(): CampaignState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createScenarioCampaign('continent_dawn');
  }
  try {
    const raw = window.localStorage.getItem(CAMPAIGN_STORAGE_KEY);
    if (!raw) return createScenarioCampaign('continent_dawn');
    const parsed: unknown = JSON.parse(raw);
    if (isValidCampaignState(parsed)) {
      return parsed;
    }
  } catch {
    // Fall back cleanly to default scenario when storage is unavailable or corrupted.
  }
  return createScenarioCampaign('continent_dawn');
}

export function saveCampaignState(state: CampaignState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(CAMPAIGN_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Best-effort local persistence.
  }
}

export function serializeCampaignJson(state: CampaignState): string {
  return JSON.stringify(state, null, 2);
}

export function parseCampaignJson(
  rawJson: string,
): { readonly ok: true; readonly state: CampaignState } | { readonly ok: false; readonly error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'Selected file is not valid JSON.' };
  }
  if (!isValidCampaignState(parsed)) {
    return {
      ok: false,
      error: 'JSON file does not match the Unciv campaign format (version 1).',
    };
  }
  return { ok: true, state: parsed };
}
