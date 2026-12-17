import { describe, expect, it } from "vitest";
import chordTie from "../fixtures/chord-tie.musicxml?raw";
import rangeXml from "../fixtures/range.musicxml?raw";
import scaleXml from "../fixtures/scale.musicxml?raw";
import { parseMusicXml } from "../../src/convert/musicxml";
import { notesToScore } from "../../src/convert/toScore";
import { eventLabel } from "../../src/theory/pitch";

function labelsOf(xml: string, autoOctave = false): { labels: string[]; warnings: string[] } {
  const parsed = parseMusicXml(xml);
  const made = notesToScore(parsed.notes, {
    basePitch: "C3",
    shaku: "low",
    transpose: 0,
    autoOctave,
    title: "測試",
    origin: "import-musicxml",
  });
  const labels = made.score.columns.flatMap((column) => column.cells.map((cell) => {
    if (cell.main?.position) return eventLabel(cell.main);
    if (cell.main?.label) return cell.main.label;
    if (cell.main?.rest) return "○";
    return "";
  })).filter(Boolean);
  return { labels, warnings: [...parsed.issues, ...made.issues].map((issue) => issue.message) };
}

describe("MusicXML", () => {
  it("自製測試檔轉成工、五、六、七、八、九", () => {
    const { labels } = labelsOf(scaleXml);
    expect(labels).toEqual(["工", "五", "六", "七", "八", "九"]);
  });

  it("低於合的音會標示；自動移八度後進入音域", () => {
    const marked = labelsOf(rangeXml, false);
    expect(marked.labels[0]).toBe("A2");
    expect(marked.warnings.some((message) => message.includes("低於"))).toBe(true);
    const shifted = labelsOf(rangeXml, true);
    expect(shifted.labels[0]).toBe("中");
    expect(shifted.labels[1]).toBe("工");
  });

  it("和弦取最高音，同音的八分音符放進半拍，延音合併", () => {
    const parsed = parseMusicXml(chordTie);
    expect(parsed.parts).toHaveLength(2);
    expect(parsed.notes.map((note) => note.midi)).toEqual([64, 53, 55, 60]);
    expect(parsed.notes[3].beats).toBe(2);
    const made = notesToScore(parsed.notes, {
      basePitch: "C3",
      shaku: "low",
      transpose: 0,
      autoOctave: false,
      title: "和弦",
      origin: "import-musicxml",
    });
    const cells = made.score.columns[0].cells;
    expect(eventLabel(cells[0].main)).toBe("六");
    expect(eventLabel(cells[1].main)).toBe("四");
    expect(eventLabel(cells[1].half)).toBe("上");
    expect(cells[2].main).toMatchObject({ position: "kou", beats: 2 });
  });

  it("不支援 timewise", () => {
    const parsed = parseMusicXml("<score-timewise></score-timewise>");
    expect(parsed.issues[0]?.severity).toBe("error");
  });
});
