import { describe, expect, it } from "vitest";
import { parseJianpu } from "../../src/convert/jianpu";
import { notesToScore } from "../../src/convert/toScore";
import { eventLabel } from "../../src/theory/pitch";

const EXAMPLE = `1=C 4/4
1 1 5 5 | 6 6 5 - | 4 4 3 3 | 2 2 1 - |
`;

describe("簡譜", () => {
  it("規格範例轉成工工四，時值正確", () => {
    const parsed = parseJianpu(EXAMPLE);
    expect(parsed.meter).toBe("4/4");
    const { score, issues } = notesToScore(parsed.notes, {
      basePitch: "C3",
      shaku: "low",
      transpose: 0,
      autoOctave: false,
      title: "範例",
      origin: "import-jianpu",
    });
    expect(issues.filter((issue) => issue.severity === "warning")).toHaveLength(0);
    const compact = score.columns.flatMap((column) => column.cells.map((cell) => eventLabel(cell.main))).filter(Boolean);
    expect(compact).toEqual(["工", "工", "八", "八", "九", "九", "八", "七", "七", "六", "六", "五", "五", "工"]);
    const longNotes = score.columns.flatMap((column) => column.cells.flatMap((cell) => (cell.main?.beats === 2 ? [cell.main] : [])));
    expect(longNotes).toHaveLength(2);
  });

  it("低八度、升記號、不認得的符號", () => {
    const parsed = parseJianpu("1=C\n1, #4 ??? 2");
    expect(parsed.issues.some((issue) => issue.message.includes("???"))).toBe(true);
    const { score } = notesToScore(parsed.notes, {
      basePitch: "C3",
      shaku: "low",
      transpose: 0,
      autoOctave: false,
      title: "片段",
      origin: "import-jianpu",
    });
    const labels = score.columns[0].cells.map((cell) => eventLabel(cell.main)).filter(Boolean);
    expect(labels[0]).toBe("合");
    expect(score.columns.flatMap((column) => column.cells).some((cell) => cell.main?.warning === "unmapped")).toBe(true);
    expect(labels.at(-1)).toBe("五");
  });
});
