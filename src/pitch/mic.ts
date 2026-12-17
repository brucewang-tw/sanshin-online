import { PitchDetector } from "pitchy";
import { CLARITY_MIN, type PitchFrame } from "./judge";

export interface MicHandle {
  stop(): void;
}

/**
 * 麥克風音訊只留在這個分頁。Analyser 不接到喇叭，也不會上傳。
 */
export async function startMicrophone(onFrame: (frame: PitchFrame) => void): Promise<MicHandle> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
  const ctx = new AudioContext();
  if (ctx.state === "suspended") await ctx.resume();
  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 2048;
  source.connect(analyser);
  const detector = PitchDetector.forFloat32Array(analyser.fftSize);
  const buffer = new Float32Array(analyser.fftSize);
  const timer = window.setInterval(() => {
    analyser.getFloatTimeDomainData(buffer);
    let sum = 0;
    for (const sample of buffer) sum += sample * sample;
    const rms = Math.sqrt(sum / buffer.length);
    const [frequency, clarity] = detector.findPitch(buffer, ctx.sampleRate);
    onFrame({
      frequency: clarity >= CLARITY_MIN && frequency > 0 ? frequency : null,
      clarity,
      rms,
    });
  }, 50);
  return {
    stop() {
      window.clearInterval(timer);
      for (const track of stream.getTracks()) track.stop();
      void ctx.close();
    },
  };
}
