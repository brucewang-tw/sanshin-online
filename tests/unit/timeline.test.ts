import { describe, expect, it } from "vitest";
import { Player, type AudioClock } from "../../src/audio/player";
import type { SoundSource } from "../../src/audio/SoundSource";
import { attacksOf, buildTimeline, secondsPerBeat } from "../../src/audio/timeline";
import { createScore } from "../../src/model/score";
import type { Score } from "../../src/model/types";
import { rhythmEtude } from "../../src/samples/builtin";

class FakeClock implements AudioClock {
  currentTime = 0;
  async resume(): Promise<void> {}
}

class FakeSource implements SoundSource {
  played: { midi: number; time: number; articulation?: string }[] = [];
  stopped = 0;
  async load(): Promise<void> {}
  play(midi: number, time: number, opts?: { articulation?: "down" | "up" | "hammer" }): void {
    this.played.push({ midi, time, articulation: opts?.articulation });
  }
  stopAll(): void {
    this.stopped += 1;
  }
}

function scoreWith(cells: Score["columns"][number]["cells"]): Score {
  const score = createScore({ title: "測試", tempo: 60, basePitch: "C3" });
  score.columns = [{ lyrics: "", cells }];
  while (score.columns[0].cells.length < 12) score.columns[0].cells.push({});
  return score;
}

describe("播放排程", () => {
  it("合、四、工在 C3 調弦送出對應的 MIDI", () => {
    const score = scoreWith([
      { main: { position: "ai" } },
      { main: { position: "yon" } },
      { main: { position: "kou" } },
    ]);
    const attacks = attacksOf(buildTimeline(score));
    expect(attacks.map((item) => item.midi)).toEqual([48, 53, 60]);
  });

  it("半拍掛音走 up，延長格不重新撥弦", () => {
    const timeline = buildTimeline(rhythmEtude());
    const first = timeline.items.find((item) => item.slot === "half");
    expect(first?.articulation).toBe("up");
    expect(first?.midi).toBe(62);
    const attacks = attacksOf(timeline);
    expect(attacks.filter((item) => item.position === "go" && item.column === 0).length).toBeGreaterThan(0);
    const continuation = timeline.items.find((item) => item.label === "ー");
    expect(continuation?.attack).toBe(false);
  });

  it("反覆整段播放兩次", () => {
    const score = scoreWith([
      { mark: "A", main: { position: "ai" } },
      { main: { position: "otsu" } },
      { jump: "A", main: { position: "ro" } },
    ]);
    expect(attacksOf(buildTimeline(score)).map((item) => item.position)).toEqual([
      "ai", "otsu", "ro", "ai", "otsu", "ro",
    ]);
  });

  it("假音源可以播放，其他模組不必改", async () => {
    const clock = new FakeClock();
    const source = new FakeSource();
    const player = new Player(clock, source, null, 0);
    player.setScore(scoreWith([{ main: { position: "ai" } }, { main: { position: "yon" } }]));
    await player.play(0);
    expect(source.played.map((item) => item.midi)).toEqual([48]);
    clock.currentTime = 1;
    player.tick();
    expect(source.played.map((item) => item.midi)).toEqual([48, 53]);
    expect(secondsPerBeat(60, 2)).toBeCloseTo(0.5, 5);
    player.setRate(2);
    expect(player.getRate()).toBe(2);
  });
});
