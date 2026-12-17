import {
  FORMAT,
  FORMAT_VERSION,
  POSITIONS,
  type Articulation,
  type Cell,
  type Column,
  type Origin,
  type PositionCode,
  type Score,
  type ScoreEvent,
  type Shaku,
  type WarningCode,
} from "./types";

export const DEFAULT_TEMPO = 80;
export const DEFAULT_CELLS_PER_COLUMN = 12;
export const DEFAULT_BEATS_PER_CELL = 1;
export const DEFAULT_BASE_PITCH = "C3";
export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

const PITCH_RE = /^[A-G](#|b)?-?[0-9]$/;
const WARNINGS = new Set<WarningCode>([
  "out-of-range-low",
  "out-of-range-high",
  "unmapped",
  "rhythm-approx",
]);

export function newId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function isPosition(value: unknown): value is PositionCode {
  return typeof value === "string" && (POSITIONS as readonly string[]).includes(value);
}

export function cellsPerColumn(score: Score): number {
  const n = score.layout?.cellsPerColumn;
  return typeof n === "number" && n >= 1 ? Math.floor(n) : DEFAULT_CELLS_PER_COLUMN;
}

export function beatsPerCell(score: Score): number {
  const n = score.layout?.beatsPerCell;
  return typeof n === "number" && n > 0 ? n : DEFAULT_BEATS_PER_CELL;
}

export function scoreTempo(score: Score): number {
  return typeof score.tempo === "number" && score.tempo > 0 ? score.tempo : DEFAULT_TEMPO;
}

export function scoreShaku(score: Score): Shaku {
  return score.tuning.shaku === "high" ? "high" : "low";
}

export interface CreateScoreInput {
  title?: string;
  basePitch?: string;
  shaku?: Shaku;
  tempo?: number;
  columns?: Column[];
  origin?: Origin;
  license?: string;
  attribution?: string;
  cells?: number;
}

export function emptyColumn(cells = DEFAULT_CELLS_PER_COLUMN): Column {
  return { lyrics: "", cells: Array.from({ length: cells }, () => ({})) };
}

export function createScore(input: CreateScoreInput = {}): Score {
  const cells = input.cells ?? DEFAULT_CELLS_PER_COLUMN;
  const stamp = nowIso();
  return {
    format: FORMAT,
    formatVersion: FORMAT_VERSION,
    id: newId(),
    title: input.title?.trim() || "未命名",
    tuning: {
      choshi: "honchoshi",
      basePitch: input.basePitch && PITCH_RE.test(input.basePitch) ? input.basePitch : DEFAULT_BASE_PITCH,
      shaku: input.shaku === "high" ? "high" : "low",
    },
    tempo: input.tempo && input.tempo > 0 ? input.tempo : DEFAULT_TEMPO,
    layout: { cellsPerColumn: cells, beatsPerCell: DEFAULT_BEATS_PER_CELL },
    columns: input.columns ?? [emptyColumn(cells)],
    source: {
      origin: input.origin ?? "user",
      license: input.license,
      attribution: input.attribution,
    },
    createdAt: stamp,
    updatedAt: stamp,
  };
}

function copyEvent(raw: unknown, path: string, errors: string[]): ScoreEvent | undefined {
  if (raw == null) return undefined;
  if (typeof raw !== "object") {
    errors.push(`${path} 不是物件`);
    return undefined;
  }
  const src = raw as Record<string, unknown>;
  const event: ScoreEvent = {};
  if (src.rest === true) event.rest = true;
  if (src.position != null) {
    if (!isPosition(src.position)) errors.push(`${path} 的譜字不正確`);
    else event.position = src.position;
  }
  if (event.rest && event.position) errors.push(`${path} 不能同時是休符又有譜字`);
  if (src.octaveUp === true) event.octaveUp = true;
  if (src.articulation === "kake" || src.articulation === "uchi") {
    event.articulation = src.articulation as Articulation;
  }
  if (typeof src.beats === "number") {
    if (!(src.beats > 0)) errors.push(`${path} 的拍數必須大於 0`);
    else event.beats = src.beats;
  }
  if (Array.isArray(src.chord)) {
    const chord: PositionCode[] = [];
    for (const item of src.chord) {
      if (!isPosition(item)) errors.push(`${path} 的和弦裡有不認得的譜字`);
      else chord.push(item);
    }
    if (chord.length) event.chord = chord;
  }
  if (typeof src.warning === "string" && WARNINGS.has(src.warning as WarningCode)) {
    event.warning = src.warning as WarningCode;
  }
  if (typeof src.label === "string" && src.label.length <= 40) event.label = src.label;
  if (!event.rest && !event.position && !event.label && !event.warning) return undefined;
  return event;
}

function copyCell(raw: unknown, path: string, errors: string[]): Cell {
  if (raw == null || typeof raw !== "object") return {};
  const src = raw as Record<string, unknown>;
  const cell: Cell = {};
  const main = copyEvent(src.main, `${path}.main`, errors);
  const half = copyEvent(src.half, `${path}.half`, errors);
  if (main) cell.main = main;
  if (half) cell.half = half;
  if (typeof src.mark === "string" && src.mark.trim()) cell.mark = src.mark.trim().slice(0, 8);
  if (typeof src.jump === "string" && src.jump.trim()) cell.jump = src.jump.trim().slice(0, 8);
  return cell;
}

export interface ParseResult {
  ok: true;
  score: Score;
  warnings: string[];
}

export interface ParseFailure {
  ok: false;
  error: string;
}

/** 把匯入的 JSON 收成一份第一版讀得懂的譜。不認得的欄位直接丟掉。 */
export function parseScoreJson(text: string): ParseResult | ParseFailure {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "這不是有效的 JSON。" };
  }
  if (raw == null || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "檔案的最外層必須是物件。" };
  }
  const src = raw as Record<string, unknown>;
  if (src.format !== FORMAT) {
    return { ok: false, error: "這不是工工四譜檔（format 必須是 sanshin-online-score）。" };
  }
  if (typeof src.formatVersion !== "number" || src.formatVersion < 1) {
    return { ok: false, error: "缺少格式版本，或版本不是正整數。" };
  }
  const warnings: string[] = [];
  if (src.formatVersion > FORMAT_VERSION) {
    warnings.push("這個檔案的版本比這個網站新，有些內容可能沒有顯示出來。");
  }
  const tuning = src.tuning;
  if (tuning == null || typeof tuning !== "object") {
    return { ok: false, error: "缺少調弦設定。" };
  }
  const tuningObj = tuning as Record<string, unknown>;
  if (tuningObj.choshi !== "honchoshi") {
    return { ok: false, error: "第一版只支援本調子。" };
  }
  if (typeof tuningObj.basePitch !== "string" || !PITCH_RE.test(tuningObj.basePitch)) {
    return { ok: false, error: "「合」的音高格式不正確，例如 C3。" };
  }
  if (!Array.isArray(src.columns)) return { ok: false, error: "缺少譜面欄位。" };
  if (typeof src.title !== "string") return { ok: false, error: "曲名必須是文字。" };

  const errors: string[] = [];
  const columns: Column[] = src.columns.map((col, index) => {
    if (col == null || typeof col !== "object") return emptyColumn();
    const c = col as Record<string, unknown>;
    const cellsRaw = Array.isArray(c.cells) ? c.cells : [];
    return {
      lyrics: typeof c.lyrics === "string" ? c.lyrics.slice(0, 200) : "",
      cells: cellsRaw.map((cell, cellIndex) => copyCell(cell, `第 ${index + 1} 欄第 ${cellIndex + 1} 格`, errors)),
    };
  });
  if (errors.length) return { ok: false, error: errors[0] };

  const layoutRaw = (src.layout ?? {}) as Record<string, unknown>;
  const cells = typeof layoutRaw.cellsPerColumn === "number" && layoutRaw.cellsPerColumn >= 1
    ? Math.floor(layoutRaw.cellsPerColumn)
    : DEFAULT_CELLS_PER_COLUMN;
  const beats = typeof layoutRaw.beatsPerCell === "number" && layoutRaw.beatsPerCell > 0
    ? layoutRaw.beatsPerCell
    : DEFAULT_BEATS_PER_CELL;

  const sourceRaw = (src.source ?? {}) as Record<string, unknown>;
  const origins: Origin[] = ["user", "builtin", "import-musicxml", "import-jianpu"];
  const origin = origins.includes(sourceRaw.origin as Origin) ? (sourceRaw.origin as Origin) : "user";

  const score: Score = {
    format: FORMAT,
    formatVersion: FORMAT_VERSION,
    id: typeof src.id === "string" && src.id.trim() ? src.id.trim() : newId(),
    title: src.title.trim() || "未命名",
    tuning: {
      choshi: "honchoshi",
      basePitch: tuningObj.basePitch,
      shaku: tuningObj.shaku === "high" ? "high" : "low",
    },
    tempo: typeof src.tempo === "number" && src.tempo > 0 ? src.tempo : DEFAULT_TEMPO,
    layout: { cellsPerColumn: cells, beatsPerCell: beats },
    columns: columns.length ? columns : [emptyColumn(cells)],
    source: {
      origin,
      license: typeof sourceRaw.license === "string" ? sourceRaw.license : undefined,
      attribution: typeof sourceRaw.attribution === "string" ? sourceRaw.attribution : undefined,
    },
    createdAt: typeof src.createdAt === "string" ? src.createdAt : nowIso(),
    updatedAt: typeof src.updatedAt === "string" ? src.updatedAt : nowIso(),
  };
  padColumns(score);
  return { ok: true, score, warnings };
}

export function padColumns(score: Score): void {
  const n = cellsPerColumn(score);
  for (const column of score.columns) {
    while (column.cells.length < n) column.cells.push({});
  }
}

export function serializeScore(score: Score): string {
  return JSON.stringify(score, null, 2);
}

export function exportFilename(score: Score, date = new Date()): string {
  const safe = (score.title || "未命名").replace(/[\\/:*?"<>|]/g, "").trim() || "未命名";
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${safe}-${y}${m}${d}.sks.json`;
}

/** 匯入時一律變成新的一首。id 空的或已經存在就換新的。 */
export function withUniqueId(score: Score, existing: Iterable<string>): Score {
  const ids = new Set(existing);
  const next = structuredClone(score);
  if (!next.id || ids.has(next.id)) next.id = newId();
  next.updatedAt = nowIso();
  return next;
}

export function touch(score: Score): void {
  score.updatedAt = nowIso();
}

export function cellHasContent(cell: Cell | undefined): boolean {
  if (!cell) return false;
  return Boolean(cell.main || cell.half || cell.mark || cell.jump);
}
