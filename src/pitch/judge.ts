import { formatScientific, frequencyToMidi } from "../theory/pitch";

/** 第一版先用的門檻。實機聽起來不對時可以再調。 */
export const TUNE_CENTS = 25;
export const CLARITY_MIN = 0.85;
export const RMS_MIN = 0.01;
export const FOLLOW_WINDOW_MS = 400;

export type JudgeStatus = "in-tune" | "sharp" | "flat" | "silent" | "unclear" | "octave";

export interface PitchFrame {
  frequency: number | null;
  clarity: number;
  rms: number;
}

export interface JudgeResult {
  status: JudgeStatus;
  cents: number | null;
  detectedMidi: number | null;
  noteName: string | null;
  targetName: string | null;
}

export function judgePitch(frame: PitchFrame, targetMidi?: number | null): JudgeResult {
  const targetName = targetMidi == null ? null : formatScientific(targetMidi);
  if (frame.rms < RMS_MIN || frame.frequency == null || frame.frequency < 20) {
    return { status: "silent", cents: null, detectedMidi: null, noteName: null, targetName };
  }
  if (frame.clarity < CLARITY_MIN) {
    return { status: "unclear", cents: null, detectedMidi: null, noteName: null, targetName };
  }
  const detected = frequencyToMidi(frame.frequency);
  if (targetMidi == null) {
    const nearest = Math.round(detected);
    const cents = (detected - nearest) * 100;
    return {
      status: Math.abs(cents) <= TUNE_CENTS ? "in-tune" : cents > 0 ? "sharp" : "flat",
      cents,
      detectedMidi: detected,
      noteName: formatScientific(nearest),
      targetName: null,
    };
  }
  const semis = detected - targetMidi;
  const cents = semis * 100;
  const octaves = Math.round(semis / 12);
  const residual = (semis - octaves * 12) * 100;
  let status: JudgeStatus;
  if (octaves !== 0 && Math.abs(residual) <= TUNE_CENTS) status = "octave";
  else if (cents > TUNE_CENTS) status = "sharp";
  else if (cents < -TUNE_CENTS) status = "flat";
  else status = "in-tune";
  return {
    status,
    cents,
    detectedMidi: detected,
    noteName: formatScientific(Math.round(detected)),
    targetName,
  };
}

export function statusLabel(status: JudgeStatus): string {
  switch (status) {
    case "in-tune":
      return "準";
    case "sharp":
      return "偏高";
    case "flat":
      return "偏低";
    case "silent":
      return "沒有聲音";
    case "unclear":
      return "不穩定";
    case "octave":
      return "八度不同";
    default:
      return "";
  }
}

export interface FollowTarget {
  midi: number;
  label: string;
}

export interface FollowProgress {
  phase: "waiting" | "judging";
  index: number;
  samples: number[];
  startedAt: number | null;
  results: JudgeStatus[];
  lastRms: number;
}

export function createFollow(): FollowProgress {
  return { phase: "waiting", index: 0, samples: [], startedAt: null, results: [], lastRms: 0 };
}

/**
 * 純函式版的跟譜一步。回傳新狀態，以及這一步是否做出了判定。
 * 起音：RMS 從門檻下升到門檻上。判定窗內取音高中位數。
 */
export function stepFollow(
  state: FollowProgress,
  frame: PitchFrame,
  targets: FollowTarget[],
  now: number,
): { state: FollowProgress; finished: JudgeResult | null } {
  const next: FollowProgress = {
    phase: state.phase,
    index: state.index,
    samples: [...state.samples],
    startedAt: state.startedAt,
    results: [...state.results],
    lastRms: frame.rms,
  };
  if (next.index >= targets.length) return { state: next, finished: null };
  const target = targets[next.index];
  if (next.phase === "waiting") {
    const onset = state.lastRms < RMS_MIN && frame.rms >= RMS_MIN;
    if (onset) {
      next.phase = "judging";
      next.startedAt = now;
      next.samples = [];
      if (frame.clarity >= CLARITY_MIN && frame.frequency != null && frame.frequency >= 20) {
        next.samples.push(frequencyToMidi(frame.frequency));
      }
    }
    return { state: next, finished: null };
  }
  if (frame.rms >= RMS_MIN && frame.clarity >= CLARITY_MIN && frame.frequency != null && frame.frequency >= 20) {
    next.samples.push(frequencyToMidi(frame.frequency));
  }
  if (next.startedAt == null || now - next.startedAt < FOLLOW_WINDOW_MS) {
    return { state: next, finished: null };
  }
  const median = medianOf(next.samples);
  const result = median == null
    ? judgePitch({ frequency: null, clarity: 0, rms: 0 }, target.midi)
    : judgePitch(
      { frequency: 440 * 2 ** ((median - 69) / 12), clarity: 1, rms: 1 },
      target.midi,
    );
  next.results.push(result.status);
  next.index += 1;
  next.phase = "waiting";
  next.samples = [];
  next.startedAt = null;
  return { state: next, finished: result };
}

function medianOf(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

export function followScore(results: JudgeStatus[]): { correct: number; total: number } {
  return { correct: results.filter((item) => item === "in-tune").length, total: results.length };
}

/** 非安全來源時，音準檢查不能開麥克風。其他功能不受影響。 */
export function micBlockedReason(isSecureContext: boolean): string | null {
  if (isSecureContext) return null;
  return "這個頁面不是用安全連線打開的（網址是 http，而且不是 localhost）。瀏覽器因此不允許使用麥克風，音準檢查暫時不能用。編曲、播放、轉譜和指板都不受影響。以後改成 https，或在自己的電腦用 localhost 開啟，就可以檢查音準。";
}
