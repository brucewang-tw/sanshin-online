import { appendArticulation, appendPositionGlyph, appendRest, svgEl } from "../glyphs/draw";
import { beatsPerCell } from "../model/score";
import type { Score, ScoreEvent, SlotName } from "../model/types";
import { eventLabel } from "../theory/pitch";

export interface ScoreViewOptions {
  selected?: { col: number; cell: number } | null;
  playing?: { col: number; cell: number } | null;
  onSelect?: (col: number, cell: number, slot: SlotName) => void;
}

const COL_W = 76;
const CELL_H = 72;
const GAP = 28;
const PAD = 16;

function eventDuration(event: ScoreEvent | undefined, halfExists: boolean, bpc: number, slot: SlotName): number {
  if (event?.beats != null) return event.beats;
  if (slot === "half" || halfExists) return bpc / 2;
  return bpc;
}

export function renderScore(score: Score, options: ScoreViewOptions = {}): SVGSVGElement {
  const bpc = beatsPerCell(score);
  const columns = score.columns;
  const rows = Math.max(1, ...columns.map((column) => column.cells.length));
  const width = PAD * 2 + columns.length * COL_W + Math.max(0, columns.length - 1) * GAP;
  const height = PAD + 28 + rows * CELL_H + 12;
  const svg = svgEl("svg");
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("width", String(width));
  svg.setAttribute("height", String(height));
  svg.setAttribute("class", "score");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", `${score.title} 的工工四`);

  let beat = 0;
  let sustainUntil = -1;

  columns.forEach((column, col) => {
    const x = PAD + (columns.length - 1 - col) * (COL_W + GAP);
    const head = svgEl("text");
    head.setAttribute("x", String(x + COL_W / 2));
    head.setAttribute("y", String(PAD + 14));
    head.setAttribute("text-anchor", "middle");
    head.setAttribute("class", "col-index");
    head.textContent = String(col + 1);
    svg.append(head);

    const lyric = column.lyrics ?? "";
    if (lyric) {
      Array.from(lyric).slice(0, rows).forEach((char, index) => {
        const text = svgEl("text");
        text.setAttribute("x", String(x + COL_W + 14));
        text.setAttribute("y", String(PAD + 28 + index * CELL_H + CELL_H * 0.62));
        text.setAttribute("class", "lyric");
        text.textContent = char;
        svg.append(text);
      });
    }

    for (let cell = 0; cell < rows; cell += 1) {
      const data = column.cells[cell] ?? {};
      const y = PAD + 28 + cell * CELL_H;
      const group = svgEl("g");
      group.setAttribute("data-col", String(col));
      group.setAttribute("data-cell", String(cell));
      const selected = options.selected?.col === col && options.selected.cell === cell;
      const playing = options.playing?.col === col && options.playing.cell === cell;
      const halfExists = Boolean(data.half && (data.half.position || data.half.rest || data.half.label));
      const mainLabel = eventLabel(data.main);
      let shown = mainLabel;
      if (!shown && sustainUntil > beat + 0.02) shown = "ー";
      group.setAttribute("data-main", shown);
      group.setAttribute("data-half", eventLabel(data.half));
      if (data.main?.articulation) group.setAttribute("data-articulation", data.main.articulation);
      if (data.half?.articulation) group.setAttribute("data-half-articulation", data.half.articulation);
      if (data.mark) group.setAttribute("data-mark", data.mark);
      if (data.jump) group.setAttribute("data-jump", data.jump);
      if (data.main?.warning || data.half?.warning) group.setAttribute("data-warning", data.main?.warning || data.half?.warning || "");

      const box = svgEl("rect");
      box.setAttribute("x", String(x));
      box.setAttribute("y", String(y));
      box.setAttribute("width", String(COL_W));
      box.setAttribute("height", String(CELL_H));
      box.setAttribute("class", `cell${selected ? " is-selected" : ""}${playing ? " is-playing" : ""}${data.main?.warning || data.half?.warning ? " is-warn" : ""}`);
      group.append(box);

      const mainHeight = halfExists ? 52 : 96;
      drawEvent(group, data.main, x + COL_W / 2, y + (halfExists ? CELL_H * 0.30 : CELL_H * 0.50), shown === "ー", mainHeight);
      if (data.half) drawEvent(group, data.half, x + COL_W / 2, y + CELL_H * 0.72, false, 52);
      if (data.mark) drawTag(group, `始${data.mark}`, x + 4, y + 12);
      if (data.jump) drawTag(group, `返${data.jump}`, x + COL_W - 28, y + 12);

      group.addEventListener("click", (event) => {
        const rect = box.getBoundingClientRect();
        const slot: SlotName = event.clientY - rect.top > rect.height * 0.62 ? "half" : "main";
        options.onSelect?.(col, cell, slot);
      });
      svg.append(group);

      if (data.main && (data.main.position || data.main.rest || data.main.label)) {
        sustainUntil = beat + eventDuration(data.main, halfExists, bpc, "main");
      }
      beat += bpc;
    }
  });

  return svg;
}

function drawTag(parent: SVGElement, label: string, x: number, y: number): void {
  const text = svgEl("text");
  text.setAttribute("x", String(x));
  text.setAttribute("y", String(y));
  text.setAttribute("class", "mark");
  text.textContent = label;
  parent.append(text);
}

function drawEvent(parent: SVGElement, event: ScoreEvent | undefined, x: number, y: number, continuation: boolean, height = 34): void {
  if (continuation && !event) {
    const text = svgEl("text");
    text.setAttribute("x", String(x));
    text.setAttribute("y", String(y + 6));
    text.setAttribute("text-anchor", "middle");
    text.setAttribute("class", "sustain");
    text.textContent = "ー";
    parent.append(text);
    return;
  }
  if (!event) return;
  if (event.rest) {
    appendRest(parent, x, y, height);
    return;
  }
  if (event.position) {
    appendPositionGlyph(parent, event.position, event.octaveUp === true, x, y, height);
    if (event.articulation) appendArticulation(parent, event.articulation, x + height * 0.46, y - height * 0.35, height * 0.7);
    return;
  }
  if (event.label) {
    const text = svgEl("text");
    text.setAttribute("x", String(x));
    text.setAttribute("y", String(y + 4));
    text.setAttribute("text-anchor", "middle");
    text.setAttribute("class", "unmapped");
    text.textContent = event.label;
    parent.append(text);
  }
}
