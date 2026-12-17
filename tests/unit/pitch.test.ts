import { describe, expect, it } from "vitest";
import {
  createFollow,
  followScore,
  judgePitch,
  micBlockedReason,
  stepFollow,
  TUNE_CENTS,
} from "../../src/pitch/judge";
import { midiToFrequency } from "../../src/theory/pitch";

describe("音準判定", () => {
  it("調音器：C4 顯示準，偏 40 音分顯示偏高", () => {
    const inTune = judgePitch({ frequency: midiToFrequency(60), clarity: 0.95, rms: 0.1 });
    expect(inTune.noteName).toBe("C4");
    expect(inTune.status).toBe("in-tune");
    const sharp = judgePitch({ frequency: midiToFrequency(60.4), clarity: 0.95, rms: 0.1 });
    expect(sharp.status).toBe("sharp");
    expect(sharp.cents ?? 0).toBeGreaterThan(TUNE_CENTS);
  });

  it("跟譜：故意彈高顯示偏高，差八度不算準", () => {
    const target = 60;
    const sharp = judgePitch({
      frequency: midiToFrequency(target + 0.5),
      clarity: 0.95,
      rms: 0.2,
    }, target);
    expect(sharp.status).toBe("sharp");
    const flat = judgePitch({
      frequency: midiToFrequency(target - 0.5),
      clarity: 0.95,
      rms: 0.2,
    }, target);
    expect(flat.status).toBe("flat");
    const octave = judgePitch({ frequency: midiToFrequency(72), clarity: 0.95, rms: 0.2 }, 60);
    expect(octave.status).toBe("octave");
    const quiet = judgePitch({ frequency: 440, clarity: 0.99, rms: 0.001 }, 60);
    expect(quiet.status).toBe("silent");
  });

  it("跟譜狀態機要等起音，並在時間窗後判定", () => {
    let state = createFollow();
    const targets = [{ midi: 60, label: "工" }];
    const silent = stepFollow(state, { frequency: null, clarity: 0, rms: 0 }, targets, 0);
    state = silent.state;
    expect(silent.finished).toBeNull();
    const onset = stepFollow(state, { frequency: midiToFrequency(60.5), clarity: 0.96, rms: 0.2 }, targets, 10);
    state = onset.state;
    expect(state.phase).toBe("judging");
    const done = stepFollow(state, { frequency: null, clarity: 0, rms: 0 }, targets, 10 + 400);
    expect(done.finished?.status).toBe("sharp");
    expect(followScore(done.state.results)).toEqual({ correct: 0, total: 1 });
  });

  it("http 且不是 localhost 時說明麥克風不能用", () => {
    expect(micBlockedReason(false)).toContain("麥克風");
    expect(micBlockedReason(true)).toBeNull();
  });
});
