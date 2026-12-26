/**
 * Aan.ai Dual-Engine Dynamic Audio Player
 * Dynamically adapts AudioContext:
 * - 22,050 Hz for Piper VITS (⚡ Fast Mode)
 * - 48,000 Hz for VoxCPM2 (🎙️ Studio Mode)
 * - 16,000 Hz for ASR extraction
 * Integrates directly with WaveSurfer.js and Web Audio API
 */

/**
 * Clamp audio samples to strict [-1.0, 1.0] range to prevent clipping
 */
export function clampAudio(audio: Float32Array): Float32Array {
  const clamped = new Float32Array(audio.length);
  for (let i = 0; i < audio.length; i++) {
    clamped[i] = Math.max(-1.0, Math.min(1.0, audio[i]));
  }
  return clamped;
}

/**
 * Decode continuous speech latents through the 48 kHz AudioVAE decoder session
 */
export async function decodeAudioVAELatents(
  latents: Float32Array,
  shape: [number, number, number], // [1, 64, L]
  vaeSession: any,
  ort: any,
  latentScale: number = 1.0
): Promise<Float32Array> {
  // Latent denormalization: divide or scale if model specifies a latent scale factor
  const scaledLatents = new Float32Array(latents.length);
  const factor = latentScale !== 0 ? latentScale : 1.0;
  for (let i = 0; i < latents.length; i++) {
    scaledLatents[i] = latents[i] / factor;
  }

  const latentTensor = new ort.Tensor('float32', scaledLatents, shape);
  const results = await vaeSession.run({ latents: latentTensor });
  const outputName = vaeSession.outputNames[0] || 'audio';
  const audioTensor = results[outputName];

  const raw = new Float32Array(audioTensor.data as Float32Array);
  return clampAudio(raw);
}

export class DualEngineAudioPlayer {
  private ctxMap: Map<number, AudioContext> = new Map();
  private currentSource: AudioBufferSourceNode | null = null;
  private currentSampleRate: number = 22050;
  private audioBuffer: AudioBuffer | null = null;
  private isPlaying: boolean = false;
  private pauseOffset: number = 0;
  private startTime: number = 0;
  private onTimeUpdateCallback?: (currentTime: number, duration: number) => void;
  private onEndedCallback?: () => void;
  private progressInterval: any = null;

  /**
   * Get or create AudioContext matching exact sample rate (22050 Hz or 48000 Hz)
   */
  public getAudioContext(sampleRate: number = 22050): AudioContext {
    this.currentSampleRate = sampleRate;
    let ctx = this.ctxMap.get(sampleRate);
    if (!ctx || ctx.state === 'closed') {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      ctx = new AudioCtx({ sampleRate });
      this.ctxMap.set(sampleRate, ctx);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(console.warn);
    }
    return ctx;
  }

  /**
   * Load raw Float32Array PCM into AudioBuffer at specified sample rate
   * Applies dynamic range clamping to [-1.0, 1.0]
   */
  public setAudioSamples(samples: Float32Array, sampleRate: number = 48000): AudioBuffer {
    const clamped = clampAudio(samples);
    const ctx = this.getAudioContext(sampleRate);
    this.stop();

    const buffer = ctx.createBuffer(1, clamped.length, sampleRate);
    buffer.getChannelData(0).set(clamped);
    this.audioBuffer = buffer;
    this.pauseOffset = 0;
    return buffer;
  }

  /**
   * Play loaded audio with callbacks
   */
  public play(
    onProgress?: (currentTime: number, duration: number) => void,
    onEnded?: () => void
  ) {
    if (!this.audioBuffer) return;
    const ctx = this.getAudioContext(this.currentSampleRate);
    if (ctx.state === 'suspended') {
      ctx.resume();
    }

    this.stopSourceOnly();

    const source = ctx.createBufferSource();
    source.buffer = this.audioBuffer;
    source.connect(ctx.destination);

    this.onTimeUpdateCallback = onProgress;
    this.onEndedCallback = onEnded;

    source.onended = () => {
      this.isPlaying = false;
      this.currentSource = null;
      this.clearIntervalTimer();
      if (this.onEndedCallback) this.onEndedCallback();
    };

    source.start(0, this.pauseOffset);
    this.startTime = ctx.currentTime - this.pauseOffset;
    this.currentSource = source;
    this.isPlaying = true;

    this.startIntervalTimer();
  }

  public pause() {
    if (!this.isPlaying || !this.currentSource) return;
    const ctx = this.getAudioContext(this.currentSampleRate);
    this.pauseOffset = ctx.currentTime - this.startTime;
    this.stopSourceOnly();
    this.isPlaying = false;
    this.clearIntervalTimer();
  }

  public stop() {
    this.stopSourceOnly();
    this.pauseOffset = 0;
    this.isPlaying = false;
    this.clearIntervalTimer();
    if (this.onTimeUpdateCallback) {
      this.onTimeUpdateCallback(0, this.getDuration());
    }
  }

  public seek(seconds: number) {
    const wasPlaying = this.isPlaying;
    this.stopSourceOnly();
    this.pauseOffset = Math.max(0, Math.min(seconds, this.getDuration()));
    if (wasPlaying) {
      this.play(this.onTimeUpdateCallback, this.onEndedCallback);
    } else if (this.onTimeUpdateCallback) {
      this.onTimeUpdateCallback(this.pauseOffset, this.getDuration());
    }
  }

  public getDuration(): number {
    return this.audioBuffer ? this.audioBuffer.duration : 0;
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  public getAudioBuffer(): AudioBuffer | null {
    return this.audioBuffer;
  }

  private stopSourceOnly() {
    if (this.currentSource) {
      try {
        this.currentSource.stop();
        this.currentSource.disconnect();
      } catch (e) {}
      this.currentSource = null;
    }
  }

  private startIntervalTimer() {
    this.clearIntervalTimer();
    this.progressInterval = setInterval(() => {
      if (!this.isPlaying || !this.audioBuffer) return;
      const ctx = this.getAudioContext(this.currentSampleRate);
      const cur = Math.min(this.audioBuffer.duration, ctx.currentTime - this.startTime);
      if (this.onTimeUpdateCallback) {
        this.onTimeUpdateCallback(cur, this.audioBuffer.duration);
      }
    }, 50);
  }

  private clearIntervalTimer() {
    if (this.progressInterval) {
      clearInterval(this.progressInterval);
      this.progressInterval = null;
    }
  }
}

export const studioPlayer = new DualEngineAudioPlayer();

