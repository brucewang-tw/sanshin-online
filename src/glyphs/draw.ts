import { GLYPH_PATHS } from "./paths";
import type { PositionCode } from "../model/types";

const SVG = "http://www.w3.org/2000/svg";

export function svgEl<K extends keyof SVGElementTagNameMap>(name: K): SVGElementTagNameMap[K] {
  return document.createElementNS(SVG, name);
}

/** 字形的原點在中心，畫布高 36。 */
export function appendGlyph(parent: SVGElement, id: string, x: number, y: number, height: number): void {
  const d = GLYPH_PATHS[id];
  if (!d) return;
  const group = svgEl("g");
  const scale = height / 36;
  group.setAttribute("transform", `translate(${x} ${y}) scale(${scale})`);
  const path = svgEl("path");
  path.setAttribute("d", d);
  path.setAttribute("fill", "currentColor");
  group.append(path);
  parent.append(group);
}

const GLYPH: Record<PositionCode, { base: string; octave?: string; sharp?: boolean }> = {
  ai: { base: "note_ai", octave: "note_iai" },
  otsu: { base: "note_otsu", octave: "note_iotsu" },
  ro: { base: "note_rou", octave: "note_irou" },
  shitaro: { base: "note_gerou" },
  yon: { base: "note_yon", octave: "note_iyon" },
  jo: { base: "note_jou", octave: "note_ijou" },
  chu: { base: "note_naka" },
  shaku: { base: "note_shaku", octave: "note_ishaku" },
  shakuSharp: { base: "note_shaku", octave: "note_ishaku", sharp: true },
  shitashaku: { base: "note_geshaku" },
  kou: { base: "note_kou", octave: "note_ikou" },
  go: { base: "note_go", octave: "note_igo" },
  roku: { base: "note_roku" },
  shichi: { base: "note_shichi" },
  hachi: { base: "note_hachi" },
  kyu: { base: "note_kyuu" },
};

export function appendPositionGlyph(
  parent: SVGElement,
  position: PositionCode,
  octaveUp: boolean,
  x: number,
  y: number,
  height: number,
): void {
  const spec = GLYPH[position];
  const id = octaveUp && spec.octave ? spec.octave : spec.base;
  appendGlyph(parent, id, x, y, height);
  if (octaveUp && !spec.octave) {
    const text = svgEl("text");
    text.setAttribute("x", String(x - height * 0.42));
    text.setAttribute("y", String(y - height * 0.28));
    text.setAttribute("font-size", String(height * 0.28));
    text.textContent = "イ";
    parent.append(text);
  }
  if (spec.sharp) appendGlyph(parent, "mark_sharp", x - height * 0.55, y, height * 0.7);
}

export function appendRest(parent: SVGElement, x: number, y: number, height: number): void {
  appendGlyph(parent, "note_maru", x, y, height);
}

export function appendArticulation(
  parent: SVGElement,
  kind: "kake" | "uchi",
  x: number,
  y: number,
  height: number,
): void {
  appendGlyph(parent, kind === "kake" ? "mark_kaki" : "mark_uchi", x, y, height);
}
