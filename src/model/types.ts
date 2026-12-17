/** 工工四文件。欄位對應 Spec 的 JSON；讀取時會忽略不認得的欄位。 */

export const FORMAT = "sanshin-online-score" as const;
export const FORMAT_VERSION = 1;

export const POSITIONS = [
  "ai",
  "otsu",
  "ro",
  "shitaro",
  "yon",
  "jo",
  "chu",
  "shaku",
  "shakuSharp",
  "shitashaku",
  "kou",
  "go",
  "roku",
  "shichi",
  "hachi",
  "kyu",
] as const;

export type PositionCode = (typeof POSITIONS)[number];
export type Articulation = "kake" | "uchi";
export type WarningCode =
  | "out-of-range-low"
  | "out-of-range-high"
  | "unmapped"
  | "rhythm-approx";
export type Shaku = "low" | "high";
export type Origin = "user" | "builtin" | "import-musicxml" | "import-jianpu";
export type SlotName = "main" | "half";

export interface ScoreEvent {
  position?: PositionCode;
  octaveUp?: boolean;
  rest?: boolean;
  articulation?: Articulation;
  /** 這個音持續幾拍。可以跨過後面的格子。 */
  beats?: number;
  /** 同時彈的其他位置。和高八度旗標共用。 */
  chord?: PositionCode[];
  warning?: WarningCode;
  /** 對不到譜字時，畫面上的音名，例如 A2。 */
  label?: string;
}

export interface Cell {
  main?: ScoreEvent;
  half?: ScoreEvent;
  /** 反覆起點的名字。 */
  mark?: string;
  /** 反覆折返，指向某個 mark。 */
  jump?: string;
}

export interface Column {
  lyrics?: string;
  cells: Cell[];
}

export interface Score {
  format: typeof FORMAT;
  formatVersion: number;
  id?: string;
  title: string;
  tuning: {
    choshi: "honchoshi";
    /** 「合」的科學音高，例如 C3。 */
    basePitch: string;
    shaku?: Shaku;
  };
  tempo?: number;
  layout?: {
    cellsPerColumn?: number;
    beatsPerCell?: number;
  };
  columns: Column[];
  source?: {
    origin?: Origin;
    license?: string;
    attribution?: string;
  };
  createdAt?: string;
  updatedAt?: string;
}

export interface ScoreSummary {
  id: string;
  title: string;
  updatedAt: string;
  basePitch: string;
}
