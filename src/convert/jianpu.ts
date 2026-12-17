import { formatScientific } from "../theory/pitch";
import type { ConvertIssue, PitchedNote } from "./types";

const STEP: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** 簡譜 1–7 在大調裡離主音的半音。 */
const DEGREE = [0, 0, 2, 4, 5, 7, 9, 11];

export interface JianpuResult {
  notes: PitchedNote[];
  issues: ConvertIssue[];
  tempo?: number;
  meter?: string;
  keyLabel: string;
}

function tonicMidi(accidental: string, letter: string): number {
  const semi = STEP[letter] + (accidental === "#" ? 1 : accidental === "b" ? -1 : 0);
  return 60 + semi;
}

/**
 * 簡譜文字。沒寫調號時是 1=C，中央的 1 是 C4，1, 是 C3。
 * 拍號只記錄，不改變「沒標時值＝1 拍」。
 */
export function parseJianpu(text: string): JianpuResult {
  const issues: ConvertIssue[] = [];
  const notes: PitchedNote[] = [];
  let keyMidi = tonicMidi("", "C");
  let keyLabel = "1=C";
  let tempo: number | undefined;
  let meter: string | undefined;

  text.split(/\r?\n/).forEach((line, lineIndex) => {
    const commentAt = line.indexOf("//");
    const body = commentAt >= 0 ? line.slice(0, commentAt) : line;
    const normalized = body
      .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xff10 + 0x30))
      .replace(/｜/g, "|");
    const tokens = normalized.split(/\s+/).filter(Boolean);
    for (const token of tokens) {
      const where = `第 ${lineIndex + 1} 行`;
      if (token === "|") continue;
      const key = /^1=(#|b)?([A-G])$/.exec(token);
      if (key) {
        keyMidi = tonicMidi(key[1] ?? "", key[2]);
        keyLabel = token;
        continue;
      }
      const tempoMatch = /^tempo=(\d+(?:\.\d+)?)$/.exec(token);
      if (tempoMatch) {
        tempo = Number(tempoMatch[1]);
        continue;
      }
      const meterMatch = /^(\d+)\/(\d+)$/.exec(token);
      if (meterMatch) {
        meter = token;
        continue;
      }
      if (token === "-") {
        const prev = notes.at(-1);
        if (!prev) issues.push({ severity: "warning", message: `${where}的延長符號前面沒有音符，已跳過` });
        else prev.beats += 1;
        continue;
      }
      const note = /^([#b]?)([0-7])([',]*)(_*)(\.*)$/.exec(token);
      if (!note) {
        issues.push({ severity: "warning", message: `${where}有不認得的符號「${token}」，已跳過` });
        continue;
      }
      const alter = note[1] === "#" ? 1 : note[1] === "b" ? -1 : 0;
      const degree = Number(note[2]);
      let octaveShift = 0;
      for (const mark of note[3]) octaveShift += mark === "'" ? 1 : -1;
      let beats = 1;
      for (let i = 0; i < note[4].length; i += 1) beats /= 2;
      if (note[5].length > 0) {
        beats *= 1.5;
        if (note[5].length > 1) {
          issues.push({ severity: "info", message: `${where}的多重附點只加了一次一半` });
        }
      }
      if (degree === 0) {
        notes.push({ midi: null, beats });
        continue;
      }
      const midi = keyMidi + DEGREE[degree] + alter + octaveShift * 12;
      notes.push({ midi, beats, label: formatScientific(midi) });
    }
  });

  if (meter) issues.push({ severity: "info", message: `已讀到拍號 ${meter}。沒有標時值的音符仍是 1 拍。` });
  return { notes, issues, tempo, meter, keyLabel };
}
