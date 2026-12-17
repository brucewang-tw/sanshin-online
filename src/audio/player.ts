import { scoreTempo } from "../model/score";
import type { Score } from "../model/types";
import type { SoundSource } from "./SoundSource";
import { buildTimeline, secondsPerBeat, type Timeline, type TimelineItem } from "./timeline";

export interface AudioClock {
  currentTime: number;
  resume(): Promise<void>;
}

const LOOKAHEAD_SEC = 0.1;

/**
 * 用音源介面排程。時鐘可以是 AudioContext，測試時也可以是假的。
 * leadIn 讓第一個音不要卡在 currentTime 上。
 */
export class Player {
  private timeline: Timeline = { items: [], endBeat: 0 };
  private tempo = 80;
  private rate = 1;
  private playing = false;
  private startTime = 0;
  private startBeat = 0;
  private pausedBeat = 0;
  private scheduled = new Set<number>();
  private loop: { start: number; end: number } | null = null;
  private loaded = false;

  constructor(
    private readonly clock: AudioClock,
    private readonly source: SoundSource,
    private readonly audio: AudioContext | null = null,
    private readonly leadIn = 0.05,
  ) {}

  setScore(score: Score): void {
    this.timeline = buildTimeline(score);
    this.tempo = scoreTempo(score);
    this.pausedBeat = 0;
    this.scheduled.clear();
    this.playing = false;
  }

  setRate(rate: number): void {
    const next = Math.min(2, Math.max(0.5, rate));
    if (this.playing) {
      const beat = this.currentBeat();
      this.rate = next;
      this.seek(beat, this.clock.currentTime + this.leadIn);
      return;
    }
    this.rate = next;
  }

  getRate(): number {
    return this.rate;
  }

  setLoop(loop: { start: number; end: number } | null): void {
    if (loop && loop.end <= loop.start) this.loop = null;
    else this.loop = loop;
  }

  async play(fromBeat?: number): Promise<void> {
    await this.clock.resume();
    if (!this.loaded) {
      await this.source.load(this.audio ?? ({} as AudioContext));
      this.loaded = true;
    }
    this.playing = true;
    this.seek(fromBeat ?? this.pausedBeat, this.clock.currentTime + this.leadIn);
  }

  pause(): void {
    if (!this.playing) return;
    this.pausedBeat = this.currentBeat();
    this.playing = false;
    this.source.stopAll();
  }

  stop(): void {
    this.playing = false;
    this.pausedBeat = 0;
    this.source.stopAll();
    this.scheduled.clear();
  }

  get playingNow(): boolean {
    return this.playing;
  }

  currentBeat(): number {
    if (!this.playing) return this.pausedBeat;
    const beat = this.startBeat + (this.clock.currentTime - this.startTime) / secondsPerBeat(this.tempo, this.rate);
    return Math.max(0, beat);
  }

  get endBeat(): number {
    return this.timeline.endBeat;
  }

  get items(): TimelineItem[] {
    return this.timeline.items;
  }

  /** 由畫面定時呼叫。只把lookahead 以內的音交給音源。 */
  tick(): void {
    if (!this.playing) return;
    const now = this.clock.currentTime;
    const beatNow = this.currentBeat();
    if (beatNow >= this.timeline.endBeat && !this.loop) {
      this.stop();
      return;
    }
    if (this.loop && beatNow >= this.loop.end - 1e-4) {
      this.seek(this.loop.start, now);
      return;
    }
    const horizon = now + LOOKAHEAD_SEC;
    this.timeline.items.forEach((item, index) => {
      if (this.scheduled.has(index) || !item.attack || item.midi == null) return;
      const time = this.timeAt(item.gridBeat);
      if (time < now - 0.002 || time > horizon) return;
      this.scheduled.add(index);
      const durationSec = Math.max(0.35, item.duration * secondsPerBeat(this.tempo, this.rate));
      const opts = { articulation: item.articulation, durationSec };
      this.source.play(item.midi, time, opts);
      for (const midi of item.chordMidis) this.source.play(midi, time, opts);
    });
  }

  private seek(beat: number, now: number): void {
    this.source.stopAll();
    this.scheduled.clear();
    this.startBeat = Math.max(0, beat);
    this.startTime = now;
    this.playing = true;
    this.tick();
  }

  private timeAt(beat: number): number {
    return this.startTime + (beat - this.startBeat) * secondsPerBeat(this.tempo, this.rate);
  }
}
