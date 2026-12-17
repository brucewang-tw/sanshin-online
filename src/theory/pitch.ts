import type { PositionCode, ScoreEvent, Shaku } from "../model/types";

/** 男、中、女弦。0 是男弦。 */
export type StringId = 0 | 1 | 2;
export type Finger = "open" | "index" | "middle" | "pinky" | "shift-index" | "shift-middle";

export interface Placement {
  position: PositionCode;
  octaveUp: boolean;
  stringId: StringId;
  /** 離該弦開放弦幾個半音。開放弦是 0。 */
  fret: number;
  /** 離「合」幾個半音。 */
  relative: number;
  finger: Finger;
}

export const MIN_RELATIVE = 0;
/** イ九。低尺時九是 21，再高八度是 33。 */
export const MAX_RELATIVE = 33;

export const POSITION_LABEL: Record<PositionCode, string> = {
  ai: "合",
  otsu: "乙",
  ro: "老",
  shitaro: "下老",
  yon: "四",
  jo: "上",
  chu: "中",
  shaku: "尺",
  shakuSharp: "尺♯",
  shitashaku: "下尺",
  kou: "工",
  go: "五",
  roku: "六",
  shichi: "七",
  hachi: "八",
  kyu: "九",
};

export const FINGER_LABEL: Record<Finger, string> = {
  open: "開放",
  index: "食指",
  middle: "中指",
  pinky: "小指",
  "shift-index": "食指（移位）",
  "shift-middle": "中指（移位）",
};

export const STRING_LABEL: Record<StringId, string> = {
  0: "男弦",
  1: "中弦",
  2: "女弦",
};

/** 桌機鍵盤。在輸入框裡打字時不會用到。 */
export const KEY_TO_POSITION: Record<string, PositionCode> = {
  a: "ai",
  s: "otsu",
  d: "ro",
  f: "shitaro",
  q: "yon",
  w: "jo",
  e: "chu",
  r: "shaku",
  t: "shakuSharp",
  y: "shitashaku",
  u: "kou",
  i: "go",
  o: "roku",
  p: "shichi",
  "[": "hachi",
  "]": "kyu",
};

export const POSITION_GROUPS: { name: string; positions: PositionCode[] }[] = [
  { name: "男弦", positions: ["ai", "otsu", "ro", "shitaro"] },
  { name: "中弦", positions: ["yon", "jo", "chu", "shaku", "shakuSharp", "shitashaku"] },
  { name: "女弦", positions: ["kou", "go", "roku", "shichi", "hachi", "kyu"] },
];

/** 第一版可選的「合」。對應 Mikuni 表的本調子高度，八度用 C3 這組。 */
export const BASE_PITCH_OPTIONS = ["A2", "Bb2", "B2", "C3", "C#3", "D3"] as const;

const STEP: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
/** 男弦、中弦、女弦開放弦離「合」的半音。本調子是 0、5、12。 */
const STRING_OPEN = [0, 5, 12] as const;

interface Proto {
  position: PositionCode;
  stringId: StringId;
  fret: number | ((shaku: Shaku) => number);
  finger: Finger;
}

const PROTOS: Proto[] = [
  { position: "ai", stringId: 0, fret: 0, finger: "open" },
  { position: "otsu", stringId: 0, fret: 2, finger: "index" },
  { position: "ro", stringId: 0, fret: 4, finger: "middle" },
  { position: "shitaro", stringId: 0, fret: 5, finger: "pinky" },
  { position: "yon", stringId: 1, fret: 0, finger: "open" },
  { position: "jo", stringId: 1, fret: 2, finger: "index" },
  { position: "chu", stringId: 1, fret: 4, finger: "middle" },
  { position: "shaku", stringId: 1, fret: (shaku) => (shaku === "high" ? 6 : 5), finger: "pinky" },
  { position: "shakuSharp", stringId: 1, fret: 6, finger: "pinky" },
  { position: "shitashaku", stringId: 1, fret: 7, finger: "pinky" },
  { position: "kou", stringId: 2, fret: 0, finger: "open" },
  { position: "go", stringId: 2, fret: 2, finger: "index" },
  { position: "roku", stringId: 2, fret: 4, finger: "middle" },
  { position: "shichi", stringId: 2, fret: 5, finger: "pinky" },
  { position: "hachi", stringId: 2, fret: 7, finger: "shift-index" },
  { position: "kyu", stringId: 2, fret: 9, finger: "shift-middle" },
];

export function parseScientificPitch(pitch: string): number | null {
  const match = /^([A-G])(#|b)?(-?)([0-9])$/.exec(pitch);
  if (!match) return null;
  const semi = STEP[match[1]] + (match[2] === "#" ? 1 : match[2] === "b" ? -1 : 0);
  const octave = (match[3] === "-" ? -1 : 1) * Number(match[4]);
  return (octave + 1) * 12 + semi;
}

export function formatScientific(midi: number): string {
  const rounded = Math.round(midi);
  const pc = ((rounded % 12) + 12) % 12;
  const octave = Math.floor(rounded / 12) - 1;
  return `${NOTE_NAMES[pc]}${octave}`;
}

/** 本調子三條開放弦的音名。合、四、工。 */
export function openStringPitches(basePitch: string): { ai: string; yon: string; kou: string } | null {
  const base = parseScientificPitch(basePitch);
  if (base == null) return null;
  const preferFlat = basePitch.includes("b");
  return {
    ai: spellPitch(base, preferFlat),
    yon: spellPitch(base + 5, preferFlat),
    kou: spellPitch(base + 12, preferFlat),
  };
}

const SHARP_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const FLAT_NAMES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];

/** 調弦標籤。含 b 的基準音用降號，其餘用升號，避免 B♭ 被印成 A♯。 */
export function spellPitch(midi: number, preferFlat: boolean): string {
  const rounded = Math.round(midi);
  const pc = ((rounded % 12) + 12) % 12;
  const octave = Math.floor(rounded / 12) - 1;
  const name = (preferFlat ? FLAT_NAMES : SHARP_NAMES)[pc];
  return `${name.replace("#", "♯").replace("b", "♭")}${octave}`;
}

export function tuningLabel(basePitch: string): string {
  const base = parseScientificPitch(basePitch);
  if (base == null) return basePitch;
  const preferFlat = basePitch.includes("b");
  return [base, base + 5, base + 12].map((midi) => spellPitch(midi, preferFlat)).join("–");
}

export function midiToFrequency(midi: number, a4 = 440): number {
  return a4 * 2 ** ((midi - 69) / 12);
}

export function frequencyToMidi(frequency: number): number {
  return 69 + 12 * Math.log2(frequency / 440);
}

/** 平均律：離山口的比例。開放弦是 0。 */
export function fretRatio(semitonesFromNut: number): number {
  if (semitonesFromNut <= 0) return 0;
  return 1 - 2 ** (-semitonesFromNut / 12);
}

/** Karplus-Strong 延遲時間。四捨五入到樣本後，會和 1/freq 有一點點差。 */
export function karplusDelaySeconds(frequency: number, sampleRate: number): number {
  const period = Math.max(2, Math.round(sampleRate / frequency));
  return period / sampleRate;
}

export function placementOf(position: PositionCode, octaveUp: boolean, shaku: Shaku): Placement {
  const proto = PROTOS.find((item) => item.position === position);
  if (!proto) throw new Error(`未知的譜字 ${position}`);
  const baseFret = typeof proto.fret === "function" ? proto.fret(shaku) : proto.fret;
  const fret = baseFret + (octaveUp ? 12 : 0);
  const relative = STRING_OPEN[proto.stringId] + fret;
  const finger: Finger = octaveUp
    ? proto.finger === "middle" || proto.finger === "shift-middle"
      ? "shift-middle"
      : "shift-index"
    : proto.finger;
  return { position, octaveUp, stringId: proto.stringId, fret, relative, finger };
}

export function allPlacements(shaku: Shaku): Placement[] {
  const out: Placement[] = [];
  for (const proto of PROTOS) {
    out.push(placementOf(proto.position, false, shaku));
    out.push(placementOf(proto.position, true, shaku));
  }
  return out;
}

export function choicesForRelative(relative: number, shaku: Shaku): Placement[] {
  return allPlacements(shaku).filter((item) => item.relative === relative);
}

/**
 * 同音多個按法時的預設。
 * 規格表優先（5→四、12→工、17→七、低尺 11→尺♯、高尺 11→尺）。
 * 其餘先不高八度，再開放弦，再較低的弦與品位。
 */
export function defaultPlacement(relative: number, shaku: Shaku): Placement | null {
  const choices = choicesForRelative(relative, shaku);
  if (choices.length === 0) return null;
  const rank = (item: Placement): number => {
    if (!item.octaveUp && relative === 5 && item.position === "yon") return -1;
    if (!item.octaveUp && relative === 12 && item.position === "kou") return -1;
    if (!item.octaveUp && relative === 17 && item.position === "shichi") return -1;
    if (!item.octaveUp && relative === 11 && shaku === "low" && item.position === "shakuSharp") return -1;
    if (!item.octaveUp && relative === 11 && shaku === "high" && item.position === "shaku") return -1;
    return (item.octaveUp ? 100 : 0) + (item.finger === "open" ? 0 : 20) + item.stringId * 5 + item.fret;
  };
  return [...choices].sort((a, b) => rank(a) - rank(b))[0] ?? null;
}

export function eventRelative(event: ScoreEvent | undefined, shaku: Shaku): number | null {
  if (!event || event.rest || !event.position) return null;
  return placementOf(event.position, event.octaveUp === true, shaku).relative;
}

export function eventMidi(event: ScoreEvent | undefined, basePitch: string, shaku: Shaku): number | null {
  const relative = eventRelative(event, shaku);
  const base = parseScientificPitch(basePitch);
  if (relative == null || base == null) return null;
  return base + relative;
}

export function chordMidis(event: ScoreEvent, basePitch: string, shaku: Shaku): number[] {
  const base = parseScientificPitch(basePitch);
  if (base == null || !event.chord?.length) return [];
  return event.chord.map((position) => base + placementOf(position, event.octaveUp === true, shaku).relative);
}

export function eventLabel(event: ScoreEvent | undefined): string {
  if (!event) return "";
  if (event.rest) return "○";
  if (event.position) {
    const name = POSITION_LABEL[event.position];
    return event.octaveUp ? `イ${name}` : name;
  }
  return event.label ?? "";
}

export function describePlacement(position: PositionCode, octaveUp: boolean, shaku: Shaku): string {
  const place = placementOf(position, octaveUp, shaku);
  const finger = FINGER_LABEL[place.finger];
  const where = place.fret === 0 ? "開放弦" : `第 ${place.fret} 格、${finger}`;
  return `${STRING_LABEL[place.stringId]}、${where}`;
}
