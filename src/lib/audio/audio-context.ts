/**
 * Web Audio API & AudioContext wrapper for 60 FPS studio playback
 */

export class StudioAudioEngine {
  private ctx: AudioContext | null = null;
  private currentSource: AudioBufferSourceNode | null = null;
  private gainNode: GainNode | null = null;
  private analyserNode: AnalyserNode | null = null;
  private audioBuffer: AudioBuffer | null = null;
  private startTime: number = 0;
  private pauseOffset: number = 0;
  private isPlaying: boolean = false;
  private playbackRate: number = 1.0;

  constructor() {
    // AudioContext is lazily initialized on user gesture
  }

  public init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AudioCtx({ sampleRate: 48000 });
      this.gainNode = this.ctx.createGain();
      this.analyserNode = this.ctx.createAnalyser();
      this.analyserNode.fftSize = 256;
      this.gainNode.connect(this.analyserNode);
      this.analyserNode.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public async loadAudioData(samples: Float32Array, sampleRate: number = 48000) {
    this.init();
    if (!this.ctx) return;

    this.stop();
    const clamped = new Float32Array(samples.length);
    for (let i = 0; i < samples.length; i++) {
      clamped[i] = Math.max(-1.0, Math.min(1.0, samples[i]));
    }
    const buffer = this.ctx.createBuffer(1, clamped.length, sampleRate);
    buffer.getChannelData(0).set(clamped);
    this.audioBuffer = buffer;
    this.pauseOffset = 0;
  }

  public play(onEnded?: () => void) {
    this.init();
    if (!this.ctx || !this.audioBuffer || this.isPlaying) return;

    const source = this.ctx.createBufferSource();
    source.buffer = this.audioBuffer;
    source.playbackRate.value = this.playbackRate;

    if (this.gainNode) {
      source.connect(this.gainNode);
    }

    source.onended = () => {
      this.isPlaying = false;
      this.currentSource = null;
      if (onEnded) onEnded();
    };

    source.start(0, this.pauseOffset);
    this.startTime = this.ctx.currentTime - this.pauseOffset;
    this.currentSource = source;
    this.isPlaying = true;
  }

  public pause() {
    if (!this.isPlaying || !this.currentSource || !this.ctx) return;
    this.pauseOffset = (this.ctx.currentTime - this.startTime) * this.playbackRate;
    this.currentSource.stop();
    this.currentSource = null;
    this.isPlaying = false;
  }

  public stop() {
    if (this.currentSource) {
      try {
        this.currentSource.stop();
      } catch {}
      this.currentSource = null;
    }
    this.pauseOffset = 0;
    this.isPlaying = false;
  }

  public seek(timeSeconds: number) {
    const wasPlaying = this.isPlaying;
    this.stop();
    this.pauseOffset = timeSeconds;
    if (wasPlaying) {
      this.play();
    }
  }

  public setVolume(vol: number) {
    if (this.gainNode) {
      this.gainNode.gain.setValueAtTime(Math.max(0, Math.min(2, vol)), this.ctx?.currentTime || 0);
    }
  }

  public setPlaybackRate(rate: number) {
    this.playbackRate = Math.max(0.25, Math.min(3.0, rate));
    if (this.currentSource && this.ctx) {
      this.currentSource.playbackRate.setValueAtTime(this.playbackRate, this.ctx.currentTime);
    }
  }

  public getCurrentTime(): number {
    if (!this.isPlaying || !this.ctx) return this.pauseOffset;
    return (this.ctx.currentTime - this.startTime) * this.playbackRate;
  }

  public getDuration(): number {
    return this.audioBuffer ? this.audioBuffer.duration : 0;
  }

  public getVisualizerData(): Uint8Array {
    if (!this.analyserNode) return new Uint8Array(0);
    const data = new Uint8Array(this.analyserNode.frequencyBinCount);
    this.analyserNode.getByteFrequencyData(data);
    return data;
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }
}

export const studioAudio = typeof window !== 'undefined' ? new StudioAudioEngine() : null;
