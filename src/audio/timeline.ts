import { beatsPerCell, cellsPerColumn, scoreShaku } from "../model/score";
import type { Cell, PositionCode, Score, ScoreEvent } from "../model/types";
import { chordMidis, eventMidi } from "../theory/pitch";

export interface TimelineItem {
  gridBeat: number;
  attack: boolean;
  midi: number | null;
  chordMidis: number[];
  duration: number;
  articulation: "down" | "up" | "hammer";
  column: number;
  cell: number;
  slot: "main" | "half";
  position?: PositionCode;
  octaveUp?: boolean;
  /** 和主音同時按的其他譜字。和主音共用 octaveUp。 */
  chord?: Array<{ position: PositionCode; octaveUp?: boolean }>;
  label?: string;
  rest?: boolean;
}

export interface Timeline {
  items: TimelineItem[];
  endBeat: number;
}

interface FlatCell {
  column: number;
  index: number;
  cell: Cell;
}

function eventPresent(event: ScoreEvent | undefined): event is ScoreEvent {
  return Boolean(event && (event.position || event.rest || event.label || event.warning));
}

/** 反覆：遇到 jump 時折返到 mark，整段一共播放兩次。 */
export function expandCells(score: Score): FlatCell[] {
  const width = cellsPerColumn(score);
  const flat: FlatCell[] = [];
  score.columns.forEach((column, columnIndex) => {
    const count = Math.max(column.cells.length, width);
    for (let index = 0; index < count; index += 1) {
      flat.push({ column: columnIndex, index, cell: column.cells[index] ?? {} });
    }
  });
  const played: FlatCell[] = [];
  const jumps = new Map<number, number>();
  let cursor = 0;
  let guard = 0;
  while (cursor < flat.length && guard < 8000) {
    guard += 1;
    played.push(flat[cursor]);
    const jump = flat[cursor].cell.jump;
    if (jump) {
      const used = jumps.get(cursor) ?? 0;
      if (used < 1) {
        const start = flat.findIndex((item) => item.cell.mark === jump);
        if (start >= 0) {
          jumps.set(cursor, used + 1);
          cursor = start;
          continue;
        }
      }
    }
    cursor += 1;
  }
  return played;
}

export function buildTimeline(score: Score): Timeline {
  const bpc = beatsPerCell(score);
  const shaku = scoreShaku(score);
  const base = score.tuning.basePitch;
  const items: TimelineItem[] = [];
  let beat = 0;

  const covering = (at: number): TimelineItem | null => {
    let found: TimelineItem | null = null;
    for (const item of items) {
      if (!item.attack) continue;
      if (item.gridBeat < at - 1e-9 && item.gridBeat + item.duration > at + 1e-9) found = item;
    }
    return found;
  };

  for (const entry of expandCells(score)) {
    const slots: Array<{ slot: "main" | "half"; at: number; event?: ScoreEvent }> = [
      { slot: "main", at: beat, event: entry.cell.main },
      { slot: "half", at: beat + bpc / 2, event: entry.cell.half },
    ];
    const halfExists = eventPresent(entry.cell.half);
    for (const slot of slots) {
      if (!eventPresent(slot.event)) {
        const cover = slot.slot === "main" ? covering(slot.at) : null;
        if (cover) {
          items.push({
            gridBeat: slot.at,
            attack: false,
            midi: cover.midi,
            chordMidis: [],
            duration: 0,
            articulation: cover.articulation,
            column: entry.column,
            cell: entry.index,
            slot: slot.slot,
            position: cover.position,
            octaveUp: cover.octaveUp,
            chord: cover.chord,
            label: "ー",
          });
        }
        continue;
      }
      let duration = slot.event.beats;
      if (duration == null) {
        duration = slot.slot === "half" || halfExists ? bpc / 2 : bpc;
      }
      const event = slot.event;
      const midi = eventMidi(event, base, shaku);
      const articulation = event.articulation === "kake"
        ? "up"
        : event.articulation === "uchi"
          ? "hammer"
          : "down";
      items.push({
        gridBeat: slot.at,
        attack: midi != null,
        midi,
        chordMidis: chordMidis(event, base, shaku),
        duration,
        articulation,
        column: entry.column,
        cell: entry.index,
        slot: slot.slot,
        position: event.position,
        octaveUp: event.octaveUp,
        chord: (event.chord ?? []).map((position) => ({
          position,
          octaveUp: event.octaveUp,
        })),
        label: event.label,
        rest: event.rest,
      });
    }
    beat += bpc;
  }
  return { items, endBeat: beat };
}

export function cellAtBeat(items: TimelineItem[], beat: number): { column: number; cell: number } | null {
  let current: TimelineItem | null = null;
  for (const item of items) {
    if (item.slot !== "main") continue;
    if (item.gridBeat <= beat + 1e-6) current = item;
  }
  if (current) return { column: current.column, cell: current.cell };
  const first = items[0];
  return first ? { column: first.column, cell: first.cell } : null;
}

/** 這一拍還在響的音。延續格不會重新撥弦，但指板仍停在那個位置。 */
export function soundingAt(items: TimelineItem[], beat: number): TimelineItem | null {
  let found: TimelineItem | null = null;
  for (const item of items) {
    if (!item.attack || item.midi == null) continue;
    if (item.gridBeat <= beat + 1e-6 && beat < item.gridBeat + item.duration - 1e-6) found = item;
  }
  return found;
}

/** 數字越大越快。秒數＝拍數 × 60 ÷ tempo ÷ 倍率。 */
export function secondsPerBeat(tempo: number, rate: number): number {
  const safeTempo = tempo > 0 ? tempo : 80;
  const safeRate = rate > 0 ? rate : 1;
  return 60 / safeTempo / safeRate;
}

export function attacksOf(timeline: Timeline): TimelineItem[] {
  return timeline.items.filter((item) => item.attack && item.midi != null);
}
