import { createScore, type CreateScoreInput } from "../model/score";
import type { Cell, Score, ScoreEvent } from "../model/types";
import {
  MAX_RELATIVE,
  MIN_RELATIVE,
  defaultPlacement,
  formatScientific,
  parseScientificPitch,
} from "../theory/pitch";
import type { ConvertIssue, ConvertOptions, PitchedNote } from "./types";

export interface ToScoreResult {
  score: Score;
  issues: ConvertIssue[];
}

function quantize(beats: number): { beats: number; approx: boolean } {
  if (!(beats > 0)) return { beats: 0.5, approx: true };
  const snapped = Math.max(0.5, Math.round(beats * 2) / 2);
  return { beats: snapped, approx: Math.abs(snapped - beats) > 0.05 };
}

/**
 * 把音高與拍數排進工工四格子。
 * 一格一拍；正好落在半拍的音放進 half。
 */
export function notesToScore(notes: PitchedNote[], options: ConvertOptions): ToScoreResult {
  const issues: ConvertIssue[] = [];
  const base = parseScientificPitch(options.basePitch);
  if (base == null) {
    return {
      score: createScore({ title: options.title }),
      issues: [{ severity: "error", message: "調弦音高不正確。" }],
    };
  }
  const cells: Cell[] = [];
  const ensure = (index: number) => {
    while (cells.length <= index) cells.push({});
  };
  let cursor = 0;

  for (const note of notes) {
    const quantized = quantize(note.beats);
    if (quantized.approx) {
      issues.push({ severity: "warning", message: "有音符的時值無法剛好對上格子，已取最接近的半拍，並標成節奏近似。" });
    }
    const beats = quantized.beats;
    const cellIndex = Math.floor((cursor + 1e-9) / 1);
    let offset = cursor - cellIndex;
    let target = cellIndex;
    if (offset >= 0.75) {
      target += 1;
      offset = 0;
    }
    ensure(target);
    const event: ScoreEvent = { beats };
    if (quantized.approx) event.warning = "rhythm-approx";

    if (note.midi == null) {
      event.rest = true;
    } else {
      let midi = note.midi + (options.transpose || 0);
      let relative = midi - base;
      const written = formatScientific(Math.round(note.midi + (options.transpose || 0)));
      if (options.autoOctave) {
        let guard = 0;
        while (relative < MIN_RELATIVE && guard < 8) {
          relative += 12;
          midi += 12;
          guard += 1;
        }
        while (relative > MAX_RELATIVE && guard < 16) {
          relative -= 12;
          midi -= 12;
          guard += 1;
        }
      }
      if (relative < MIN_RELATIVE) {
        event.warning = "out-of-range-low";
        event.label = written;
        issues.push({ severity: "warning", message: `${written} 低於「合」，已標示，播放時不發聲。` });
      } else if (relative > MAX_RELATIVE) {
        event.warning = "out-of-range-high";
        event.label = written;
        issues.push({ severity: "warning", message: `${written} 高於「イ九」，已標示，播放時不發聲。` });
      } else {
        const place = defaultPlacement(relative, options.shaku);
        if (!place) {
          event.warning = "unmapped";
          event.label = formatScientific(Math.round(midi));
          issues.push({ severity: "warning", message: `${event.label} 在本調子對不到譜字，已標示。` });
        } else {
          event.position = place.position;
          if (place.octaveUp) event.octaveUp = true;
        }
      }
    }

    if (offset >= 0.25 && offset < 0.75) cells[target].half = event;
    else cells[target].main = event;
    const end = cursor + beats;
    ensure(Math.floor((end - 1e-9) / 1));
    cursor = end;
  }

  if (cells.length === 0) cells.push({});
  const width = 12;
  const columns = [];
  for (let index = 0; index < cells.length; index += width) {
    const slice = cells.slice(index, index + width);
    while (slice.length < width) slice.push({});
    columns.push({ lyrics: "", cells: slice });
  }

  const input: CreateScoreInput = {
    title: options.title,
    basePitch: options.basePitch,
    shaku: options.shaku,
    tempo: options.tempo,
    columns,
    origin: options.origin,
    license: options.origin === "user" ? undefined : "自製",
  };
  return { score: createScore(input), issues };
}
