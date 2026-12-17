import type { ConvertIssue, PitchedNote } from "./types";
import { child, children, childText, parseXml, type XmlNode } from "./xml";

const STEP: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export interface MusicXmlPart {
  id: string;
  name: string;
}

export interface MusicXmlResult {
  notes: PitchedNote[];
  issues: ConvertIssue[];
  parts: MusicXmlPart[];
  voices: string[];
}

export interface MusicXmlOptions {
  partIndex?: number;
  voice?: string | null;
}

function tieTypes(note: XmlNode): Set<string> {
  const types = new Set<string>();
  for (const tie of children(note, "tie")) {
    if (tie.attrs.type) types.add(tie.attrs.type);
  }
  const notations = child(note, "notations");
  for (const tied of children(notations, "tied")) {
    if (tied.attrs.type) types.add(tied.attrs.type);
  }
  return types;
}

function pitchMidi(note: XmlNode, transpose: number): number | null {
  const pitch = child(note, "pitch");
  if (!pitch) return null;
  const step = childText(pitch, "step") ?? "C";
  const alter = Number(childText(pitch, "alter") ?? "0");
  const octave = Number(childText(pitch, "octave") ?? "4");
  return (octave + 1) * 12 + (STEP[step] ?? 0) + alter + transpose;
}

export function parseMusicXml(xml: string, options: MusicXmlOptions = {}): MusicXmlResult {
  const issues: ConvertIssue[] = [];
  let root: XmlNode;
  try {
    root = parseXml(xml);
  } catch (error) {
    return {
      notes: [],
      issues: [{ severity: "error", message: error instanceof Error ? error.message : "無法讀取 MusicXML" }],
      parts: [],
      voices: [],
    };
  }
  if (root.name === "score-timewise") {
    return {
      notes: [],
      issues: [{ severity: "error", message: "第一版不支援 timewise。請改存 partwise 的 .musicxml 或 .xml。" }],
      parts: [],
      voices: [],
    };
  }
  if (root.name !== "score-partwise") {
    return {
      notes: [],
      issues: [{ severity: "error", message: "找不到 score-partwise。請確認這是未壓縮的 MusicXML。" }],
      parts: [],
      voices: [],
    };
  }

  const partList = child(root, "part-list");
  const parts: MusicXmlPart[] = children(partList, "score-part").map((part, index) => ({
    id: part.attrs.id || `P${index + 1}`,
    name: childText(part, "part-name") || `聲部 ${index + 1}`,
  }));
  const partNodes = children(root, "part");
  if (partNodes.length === 0) {
    return { notes: [], issues: [{ severity: "error", message: "檔案裡沒有 part。" }], parts, voices: [] };
  }
  const partIndex = Math.min(Math.max(options.partIndex ?? 0, 0), partNodes.length - 1);
  const part = partNodes[partIndex];

  const voices: string[] = [];
  let warnedRepeat = false;
  let warnedBackup = false;
  let warnedGrace = false;
  let divisions = 1;
  let transpose = 0;
  const staged: { note: XmlNode; beats: number; midi: number | null }[] = [];

  for (const measure of children(part, "measure")) {
    for (const node of measure.children) {
      if (node.name === "attributes") {
        const nextDivisions = Number(childText(node, "divisions"));
        if (nextDivisions > 0) divisions = nextDivisions;
        const chromatic = childText(child(node, "transpose"), "chromatic");
        if (chromatic != null && chromatic !== "") transpose = Number(chromatic) || 0;
      } else if (node.name === "barline") {
        if (!warnedRepeat && child(node, "repeat")) {
          warnedRepeat = true;
          issues.push({ severity: "info", message: "檔案有反覆記號。第一版不展開，請在編輯器自己加上反覆。" });
        }
      } else if (node.name === "backup" || node.name === "forward") {
        if (!warnedBackup) {
          warnedBackup = true;
          issues.push({ severity: "info", message: "檔案有 backup 或 forward。第一版依所選聲部在文件中的順序讀取。" });
        }
      } else if (node.name === "note") {
        if (child(node, "grace")) {
          if (!warnedGrace) {
            warnedGrace = true;
            issues.push({ severity: "info", message: "裝飾音（grace）已略過。" });
          }
          continue;
        }
        const voice = childText(node, "voice") ?? "1";
        if (!voices.includes(voice)) voices.push(voice);
        const duration = Number(childText(node, "duration") ?? "0");
        const beats = divisions > 0 ? duration / divisions : 0;
        const midi = child(node, "rest") ? null : pitchMidi(node, transpose);
        staged.push({ note: node, beats, midi });
      }
    }
  }

  const voice = options.voice && voices.includes(options.voice) ? options.voice : voices[0] ?? "1";
  const notes: PitchedNote[] = [];
  for (const item of staged) {
    const itemVoice = childText(item.note, "voice") ?? "1";
    if (itemVoice !== voice) continue;
    if (!(item.beats > 0)) continue;
    const ties = tieTypes(item.note);
    if (child(item.note, "chord")) {
      const prev = notes.at(-1);
      if (prev && item.midi != null && (prev.midi == null || item.midi > prev.midi)) {
        prev.midi = item.midi;
        prev.label = undefined;
      }
      continue;
    }
    if (ties.has("stop")) {
      const prev = [...notes].reverse().find((note) => note.midi === item.midi) ?? notes.at(-1);
      if (prev) {
        prev.beats += item.beats;
        if (!ties.has("start")) continue;
        continue;
      }
    }
    notes.push({ midi: item.midi, beats: item.beats });
  }

  if (parts.length > 1) {
    issues.push({ severity: "info", message: `這份樂譜有 ${parts.length} 個 part，目前使用「${parts[partIndex]?.name ?? ""}」。` });
  }
  if (voices.length > 1) {
    issues.push({ severity: "info", message: `這個 part 有聲部 ${voices.join("、")}，目前使用第 ${voice} 聲部。` });
  }
  return { notes, issues, parts, voices };
}
