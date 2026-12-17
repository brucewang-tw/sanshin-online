import type { PlayOptions, SoundSource } from "./SoundSource";
import { karplusDelaySeconds, midiToFrequency } from "../theory/pitch";

interface LiveGraph {
  nodes: AudioNode[];
  stopAt: number;
}

/**
 * 自製的 Karplus-Strong 撥弦。
 * 雜訊激發一次，經過延遲與低通回授。沒有使用任何現成音源檔。
 */
export class KarplusStrongSource implements SoundSource {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private volume = 0.8;
  private live: LiveGraph[] = [];

  async load(ctx: AudioContext): Promise<void> {
    this.ctx = ctx;
    if (!this.master || this.master.context !== ctx) {
      this.master = ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(ctx.destination);
    }
  }

  setVolume(value: number): void {
    this.volume = Math.min(1, Math.max(0, value));
    if (this.master) this.master.gain.value = this.volume;
  }

  play(midi: number, time: number, opts?: PlayOptions): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master) return;
    this.sweep(ctx.currentTime);
    const frequency = midiToFrequency(midi);
    const articulation = opts?.articulation ?? "down";
    const duration = Math.max(0.25, opts?.durationSec ?? 0.8);
    const delaySec = karplusDelaySeconds(frequency, ctx.sampleRate);
    const samples = Math.max(2, Math.round(delaySec * ctx.sampleRate));
    const buffer = ctx.createBuffer(1, samples, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let previous = 0;
    for (let i = 0; i < samples; i += 1) {
      const white = Math.random() * 2 - 1;
      previous = previous * 0.5 + white * 0.5;
      data[i] = previous;
    }
    const softness = articulation === "hammer" ? 0.35 : articulation === "up" ? 0.75 : 1;
    for (let i = 0; i < samples; i += 1) data[i] *= softness;

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const delay = ctx.createDelay(1);
    delay.delayTime.setValueAtTime(delaySec, time);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 0.4;
    const brightness = articulation === "up" ? 3200 : articulation === "hammer" ? 900 : 2000;
    filter.frequency.setValueAtTime(brightness, time);
    const feedback = ctx.createGain();
    const decay = articulation === "hammer" ? 0.9 : articulation === "up" ? 0.945 : 0.965;
    feedback.gain.setValueAtTime(decay, time);
    const stopAt = time + duration + 0.15;
    feedback.gain.linearRampToValueAtTime(0.0001, stopAt);
    const env = ctx.createGain();
    const peak = articulation === "hammer" ? 0.45 : 0.85;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.exponentialRampToValueAtTime(peak, time + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, stopAt);

    noise.connect(delay);
    delay.connect(filter);
    filter.connect(feedback);
    feedback.connect(delay);
    filter.connect(env);
    env.connect(master);
    noise.start(time);
    noise.stop(time + delaySec + 0.02);
    this.live.push({ nodes: [noise, delay, filter, feedback, env], stopAt });
  }

  stopAll(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    for (const item of this.live) {
      for (const node of item.nodes) node.disconnect();
    }
    this.live = [];
    if (this.master) {
      this.master.disconnect();
      this.master = ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(ctx.destination);
    }
  }

  private sweep(now: number): void {
    this.live = this.live.filter((item) => {
      if (item.stopAt > now) return true;
      for (const node of item.nodes) node.disconnect();
      return false;
    });
  }
}
