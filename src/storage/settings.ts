import { DEFAULT_BASE_PITCH, DEFAULT_TEMPO } from "../model/score";
import type { Shaku } from "../model/types";

const KEY = "sanshin-online-settings";

export interface Settings {
  basePitch: string;
  shaku: Shaku;
  volume: number;
  showFingering: boolean;
  tempo: number;
}

export const DEFAULT_SETTINGS: Settings = {
  basePitch: DEFAULT_BASE_PITCH,
  shaku: "low",
  volume: 0.8,
  showFingering: true,
  tempo: DEFAULT_TEMPO,
};

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<Settings>;
    return {
      basePitch: typeof parsed.basePitch === "string" ? parsed.basePitch : DEFAULT_SETTINGS.basePitch,
      shaku: parsed.shaku === "high" ? "high" : "low",
      volume: typeof parsed.volume === "number" ? Math.min(1, Math.max(0, parsed.volume)) : DEFAULT_SETTINGS.volume,
      showFingering: parsed.showFingering !== false,
      tempo: typeof parsed.tempo === "number" && parsed.tempo > 0 ? parsed.tempo : DEFAULT_SETTINGS.tempo,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: Settings): void {
  localStorage.setItem(KEY, JSON.stringify(settings));
}
