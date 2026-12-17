/** 播放程式只依賴這個介面。換成取樣音源時不必改排程。 */

export interface PlayOptions {
  articulation?: "down" | "up" | "hammer";
  durationSec?: number;
}

export interface SoundSource {
  load(ctx: AudioContext): Promise<void>;
  play(midi: number, time: number, opts?: PlayOptions): void;
  stopAll(): void;
}
