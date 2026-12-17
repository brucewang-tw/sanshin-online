import type { Origin, Shaku } from "../model/types";

export interface PitchedNote {
  /** null 代表休符。 */
  midi: number | null;
  beats: number;
  label?: string;
}

export interface ConvertIssue {
  severity: "info" | "warning" | "error";
  message: string;
}

export interface ConvertOptions {
  basePitch: string;
  shaku: Shaku;
  /** 全部音一起移動的半音數。 */
  transpose: number;
  autoOctave: boolean;
  tempo?: number;
  title: string;
  origin: Origin;
}
