import { svgEl } from "../glyphs/draw";
import type { PositionCode, Shaku } from "../model/types";
import {
  FINGER_LABEL,
  POSITION_LABEL,
  STRING_LABEL,
  allPlacements,
  fretRatio,
  type StringId,
} from "../theory/pitch";

export interface FretActive {
  position: PositionCode;
  octaveUp?: boolean;
}

const WIDTH = 760;
const HEIGHT = 250;
const NUT_X = 78;
const END_X = 720;

export function renderFretboard(shaku: Shaku, active: FretActive[], showFingering: boolean): SVGSVGElement {
  const svg = svgEl("svg");
  svg.setAttribute("viewBox", `0 0 ${WIDTH} ${HEIGHT}`);
  svg.setAttribute("class", "fretboard");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", "三線棹的按弦位置，實際位置因樂器而異，僅供參考");

  const neck = svgEl("rect");
  neck.setAttribute("x", "64");
  neck.setAttribute("y", "36");
  neck.setAttribute("width", String(END_X - 50));
  neck.setAttribute("height", "150");
  neck.setAttribute("rx", "8");
  neck.setAttribute("class", "neck");
  svg.append(neck);

  const nut = svgEl("rect");
  nut.setAttribute("x", String(NUT_X - 3));
  nut.setAttribute("y", "32");
  nut.setAttribute("width", "6");
  nut.setAttribute("height", "158");
  nut.setAttribute("class", "nut");
  svg.append(nut);

  const strings: StringId[] = [2, 1, 0];
  const yOf: Record<StringId, number> = { 2: 68, 1: 110, 0: 152 };
  for (const stringId of strings) {
    const y = yOf[stringId];
    const line = svgEl("line");
    line.setAttribute("x1", String(NUT_X));
    line.setAttribute("x2", String(END_X));
    line.setAttribute("y1", String(y));
    line.setAttribute("y2", String(y));
    line.setAttribute("class", `string string-${stringId}`);
    svg.append(line);
    const label = svgEl("text");
    label.setAttribute("x", "8");
    label.setAttribute("y", String(y + 4));
    label.setAttribute("class", "string-name");
    label.textContent = STRING_LABEL[stringId];
    svg.append(label);
  }

  const activeKeys = new Set(active.map((item) => `${item.position}:${item.octaveUp ? 1 : 0}`));
  for (const place of allPlacements(shaku)) {
    const y = yOf[place.stringId];
    const x = NUT_X + (END_X - NUT_X) * fretRatio(place.fret);
    const key = `${place.position}:${place.octaveUp ? 1 : 0}`;
    const on = activeKeys.has(key);
    if (!on && place.octaveUp) continue;
    const dot = svgEl("circle");
    dot.setAttribute("cx", String(x));
    dot.setAttribute("cy", String(y));
    dot.setAttribute("r", on ? "9" : "4");
    dot.setAttribute("class", `fret-dot finger-${place.finger}${on ? " is-active" : ""}`);
    dot.setAttribute("data-position", place.position);
    dot.setAttribute("data-octave", place.octaveUp ? "1" : "0");
    dot.setAttribute("data-string", String(place.stringId));
    dot.setAttribute("data-fret", String(place.fret));
    if (on) dot.setAttribute("data-active", "1");
    svg.append(dot);
    if (on) {
      const text = svgEl("text");
      text.setAttribute("x", String(x));
      text.setAttribute("y", String(y - 14));
      text.setAttribute("text-anchor", "middle");
      text.setAttribute("class", "fret-label");
      const name = `${place.octaveUp ? "イ" : ""}${POSITION_LABEL[place.position]}`;
      text.textContent = showFingering ? `${name} ${FINGER_LABEL[place.finger]}` : name;
      svg.append(text);
    }
  }

  const note = svgEl("text");
  note.setAttribute("x", "8");
  note.setAttribute("y", "230");
  note.setAttribute("class", "fret-note");
  note.textContent = "實際位置因樂器而異，僅供參考。";
  svg.append(note);
  return svg;
}

export function activeFromEvent(position: PositionCode | undefined, octaveUp: boolean | undefined): FretActive[] {
  if (!position) return [];
  return [{ position, octaveUp: octaveUp === true }];
}
