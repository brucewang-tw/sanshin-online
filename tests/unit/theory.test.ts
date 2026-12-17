import { describe, expect, it } from "vitest";
import type { PositionCode } from "../../src/model/types";
import {
  choicesForRelative,
  defaultPlacement,
  eventMidi,
  fretRatio,
  karplusDelaySeconds,
  midiToFrequency,
  openStringPitches,
  placementOf,
  tuningLabel,
} from "../../src/theory/pitch";

const LOW: Array<[PositionCode, number, string]> = [
  ["ai", 48, "C3"],
  ["otsu", 50, "D3"],
  ["ro", 52, "E3"],
  ["shitaro", 53, "F3"],
  ["yon", 53, "F3"],
  ["jo", 55, "G3"],
  ["chu", 57, "A3"],
  ["shaku", 58, "A#3"],
  ["shakuSharp", 59, "B3"],
  ["shitashaku", 60, "C4"],
  ["kou", 60, "C4"],
  ["go", 62, "D4"],
  ["roku", 64, "E4"],
  ["shichi", 65, "F4"],
  ["hachi", 67, "G4"],
  ["kyu", 69, "A4"],
];

describe("音高對照", () => {
  it("本調子 C3 的每個譜字對上規格表", () => {
    for (const [position, midi] of LOW) {
      expect(eventMidi({ position }, "C3", "low"), position).toBe(midi);
    }
    expect(eventMidi({ position: "kou", octaveUp: true }, "C3", "low")).toBe(72);
    expect(eventMidi({ position: "kyu", octaveUp: true }, "C3", "low")).toBe(81);
  });

  it("合改成 D3 時，開放弦跟着升", () => {
    expect(eventMidi({ position: "ai" }, "D3", "low")).toBe(50);
    expect(openStringPitches("C3")).toEqual({ ai: "C3", yon: "F3", kou: "C4" });
    expect(tuningLabel("C3")).toBe("C3–F3–C4");
    expect(tuningLabel("Bb2")).toBe("B♭2–E♭3–B♭3");
  });

  it("低尺的尺是 10，高尺的尺是 11", () => {
    expect(placementOf("shaku", false, "low").relative).toBe(10);
    expect(placementOf("shaku", false, "high").relative).toBe(11);
  });

  it("同音預設按法", () => {
    expect(defaultPlacement(5, "low")?.position).toBe("yon");
    expect(choicesForRelative(5, "low").map((item) => item.position)).toContain("shitaro");
    expect(defaultPlacement(12, "low")?.position).toBe("kou");
    expect(defaultPlacement(17, "low")?.position).toBe("shichi");
    expect(defaultPlacement(11, "low")?.position).toBe("shakuSharp");
    expect(defaultPlacement(11, "high")?.position).toBe("shaku");
    expect(defaultPlacement(1, "low")).toBeNull();
  });

  it("頻率與指板比例", () => {
    expect(midiToFrequency(48)).toBeCloseTo(130.8128, 3);
    expect(midiToFrequency(53)).toBeCloseTo(174.6141, 3);
    expect(midiToFrequency(60)).toBeCloseTo(261.6256, 3);
    expect(midiToFrequency(69)).toBeCloseTo(440, 5);
    expect(fretRatio(0)).toBe(0);
    expect(fretRatio(12)).toBeCloseTo(0.5, 5);
    expect(karplusDelaySeconds(440, 44100)).toBeCloseTo(1 / 440, 3);
    expect(placementOf("kou", true, "low").fret).toBe(12);
  });
});
