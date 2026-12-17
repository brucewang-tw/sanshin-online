import { describe, expect, it } from "vitest";
import { inputPosition } from "../../src/editor/edit";
import {
  createScore,
  exportFilename,
  parseScoreJson,
  serializeScore,
  withUniqueId,
} from "../../src/model/score";

describe("資料模型", () => {
  it("新譜可以序列化再讀回來", () => {
    const score = createScore({ title: "練習", basePitch: "C3" });
    const edited = inputPosition(score, { col: 0, cell: 0, slot: "main" }, "kou", {
      octaveUp: false,
      half: false,
      articulation: "kake",
      chord: false,
    });
    const parsed = parseScoreJson(serializeScore(edited));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.score.columns[0].cells[0].main).toMatchObject({ position: "kou", articulation: "kake" });
    expect(parsed.score.tuning).toMatchObject({ choshi: "honchoshi", basePitch: "C3" });
  });

  it("忽略不認得的欄位，版本較新時提出警告", () => {
    const raw = {
      format: "sanshin-online-score",
      formatVersion: 2,
      title: "未來",
      futureThing: { huge: true },
      tuning: { choshi: "honchoshi", basePitch: "C3" },
      columns: [{ cells: [{ main: { position: "ai" }, extra: 1 }] }],
    };
    const parsed = parseScoreJson(JSON.stringify(raw));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.warnings.length).toBeGreaterThan(0);
    expect(parsed.score.columns[0].cells[0].main?.position).toBe("ai");
    expect("futureThing" in parsed.score).toBe(false);
  });

  it("拒絕不是這個格式的 JSON，也拒絕休符又有譜字", () => {
    expect(parseScoreJson("[]").ok).toBe(false);
    const wrong = parseScoreJson(JSON.stringify({ hello: 1 }));
    expect(wrong.ok).toBe(false);
    if (!wrong.ok) expect(wrong.error).toContain("sanshin-online-score");
    const bad = parseScoreJson(JSON.stringify({
      format: "sanshin-online-score",
      formatVersion: 1,
      title: "錯",
      tuning: { choshi: "honchoshi", basePitch: "C3" },
      columns: [{ cells: [{ main: { rest: true, position: "ai" } }] }],
    }));
    expect(bad.ok).toBe(false);
  });

  it("匯入時 id 重複會換新的，檔名含日期", () => {
    const score = createScore({ title: "甲/乙" });
    score.id = "same";
    const next = withUniqueId(score, ["same"]);
    expect(next.id).not.toBe("same");
    expect(exportFilename(score, new Date("2026-12-17T00:00:00"))).toBe("甲乙-20261217.sks.json");
  });
});
