import { cellsPerColumn, emptyColumn, newId, nowIso, touch } from "../model/score";
import type { Articulation, Cell, PositionCode, Score, ScoreEvent, Shaku, SlotName } from "../model/types";

export interface Locator {
  col: number;
  cell: number;
  slot: SlotName;
}

function clone(score: Score): Score {
  return structuredClone(score);
}

function columnCells(score: Score, col: number): Cell[] {
  while (score.columns.length <= col) score.columns.push(emptyColumn(cellsPerColumn(score)));
  const cells = score.columns[col].cells;
  const width = cellsPerColumn(score);
  while (cells.length < width) cells.push({});
  return cells;
}

export function setTitle(score: Score, title: string): Score {
  const next = clone(score);
  next.title = title;
  touch(next);
  return next;
}

export function setTempo(score: Score, tempo: number): Score {
  const next = clone(score);
  next.tempo = tempo > 0 ? tempo : next.tempo;
  touch(next);
  return next;
}

export function setBasePitch(score: Score, basePitch: string): Score {
  const next = clone(score);
  next.tuning.basePitch = basePitch;
  touch(next);
  return next;
}

export function setShaku(score: Score, shaku: Shaku): Score {
  const next = clone(score);
  next.tuning.shaku = shaku;
  touch(next);
  return next;
}

export function setLyrics(score: Score, col: number, lyrics: string): Score {
  const next = clone(score);
  columnCells(next, col);
  next.columns[col].lyrics = lyrics.slice(0, 200);
  touch(next);
  return next;
}

export function clearSlot(score: Score, loc: Locator): Score {
  const next = clone(score);
  const cells = columnCells(next, loc.col);
  const cell = cells[loc.cell];
  if (cell) delete cell[loc.slot];
  touch(next);
  return next;
}

export interface InputOptions {
  octaveUp: boolean;
  half: boolean;
  articulation: Articulation | null;
  chord: boolean;
}

export function inputPosition(score: Score, loc: Locator, position: PositionCode, options: InputOptions): Score {
  const next = clone(score);
  const cells = columnCells(next, loc.col);
  const cell = cells[loc.cell] ?? {};
  cells[loc.cell] = cell;
  if (options.chord && cell.main?.position) {
    const chord = new Set(cell.main.chord ?? []);
    if (position !== cell.main.position) chord.add(position);
    cell.main.chord = [...chord];
    touch(next);
    return next;
  }
  const slot: SlotName = options.half ? "half" : loc.slot === "half" || options.half ? "half" : "main";
  const event: ScoreEvent = { position };
  if (options.octaveUp) event.octaveUp = true;
  if (options.articulation) event.articulation = options.articulation;
  cell[slot] = event;
  if (slot === "half" && cell.main && (cell.main.beats == null || cell.main.beats >= 1)) {
    cell.main.beats = 0.5;
  }
  touch(next);
  return next;
}

export function inputRest(score: Score, loc: Locator, half: boolean): Score {
  const next = clone(score);
  const cells = columnCells(next, loc.col);
  const cell = cells[loc.cell] ?? {};
  cells[loc.cell] = cell;
  const slot: SlotName = half ? "half" : "main";
  cell[slot] = { rest: true };
  touch(next);
  return next;
}

export function setArticulation(score: Score, loc: Locator, articulation: Articulation | null): Score {
  const next = clone(score);
  const cell = columnCells(next, loc.col)[loc.cell];
  const event = cell?.[loc.slot];
  if (!event || event.rest) return score;
  if (articulation) event.articulation = articulation;
  else delete event.articulation;
  touch(next);
  return next;
}

export function replaceEventPosition(score: Score, loc: Locator, position: PositionCode, octaveUp: boolean): Score {
  const next = clone(score);
  const event = columnCells(next, loc.col)[loc.cell]?.[loc.slot];
  if (!event || event.rest) return score;
  event.position = position;
  if (octaveUp) event.octaveUp = true;
  else delete event.octaveUp;
  touch(next);
  return next;
}

export function setMark(score: Score, loc: Locator, mark: string): Score {
  const next = clone(score);
  const cell = columnCells(next, loc.col)[loc.cell];
  if (!cell) return score;
  const name = mark.trim().slice(0, 8);
  if (name) cell.mark = name;
  else delete cell.mark;
  touch(next);
  return next;
}

export function setJump(score: Score, loc: Locator, jump: string): Score {
  const next = clone(score);
  const cell = columnCells(next, loc.col)[loc.cell];
  if (!cell) return score;
  const name = jump.trim().slice(0, 8);
  if (name) cell.jump = name;
  else delete cell.jump;
  touch(next);
  return next;
}

export function insertCell(score: Score, col: number, index: number): Score {
  const next = clone(score);
  const width = cellsPerColumn(next);
  let carry: Cell | null = {};
  for (let cursor = col; cursor < next.columns.length; cursor += 1) {
    const cells = columnCells(next, cursor);
    if (cursor === col) cells.splice(index, 0, {});
    else cells.unshift(carry ?? {});
    if (cells.length > width) carry = cells.pop() ?? {};
    else {
      carry = null;
      break;
    }
  }
  if (carry && (carry.main || carry.half || carry.mark || carry.jump)) {
    const column = emptyColumn(width);
    column.cells[0] = carry;
    next.columns.push(column);
  }
  touch(next);
  return next;
}

export function deleteCellAt(score: Score, col: number, index: number): Score {
  const next = clone(score);
  const width = cellsPerColumn(next);
  for (let cursor = col; cursor < next.columns.length; cursor += 1) {
    const cells = columnCells(next, cursor);
    if (cursor === col) cells.splice(index, 1);
    const following = next.columns[cursor + 1];
    if (following) {
      while (following.cells.length < width) following.cells.push({});
      cells.push(following.cells.shift() ?? {});
    } else if (cells.length < width) {
      cells.push({});
    }
  }
  touch(next);
  return next;
}

export function addColumn(score: Score): Score {
  const next = clone(score);
  next.columns.push(emptyColumn(cellsPerColumn(next)));
  touch(next);
  return next;
}

export function deleteColumn(score: Score, col: number): Score {
  if (score.columns.length <= 1) return score;
  const next = clone(score);
  next.columns.splice(col, 1);
  touch(next);
  return next;
}

export function duplicateScore(score: Score): Score {
  const next = clone(score);
  next.id = newId();
  next.title = `${score.title}（複本）`;
  next.source = { origin: "user", license: score.source?.license, attribution: score.source?.attribution };
  const stamp = nowIso();
  next.createdAt = stamp;
  next.updatedAt = stamp;
  return next;
}

export function advance(score: Score, loc: Locator, backwards = false): Locator {
  const width = cellsPerColumn(score);
  let { col, cell } = loc;
  const slot: SlotName = "main";
  if (backwards) {
    cell -= 1;
    if (cell < 0) {
      col -= 1;
      cell = width - 1;
    }
  } else {
    cell += 1;
    if (cell >= width) {
      col += 1;
      cell = 0;
    }
  }
  if (col < 0) return { col: 0, cell: 0, slot };
  if (col >= score.columns.length) return { col: score.columns.length - 1, cell: width - 1, slot };
  return { col, cell, slot };
}
