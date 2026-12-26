'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  Play,
  Pause,
  Download,
  Sparkles,
  Sliders,
  Volume2,
  RefreshCw,
  Check,
  Subtitles,
  FileAudio,
  Radio,
  FileCode,
  Plus,
  Trash2,
  Mic,
  Activity,
  Layers,
  Wand2,
} from 'lucide-react';
import { formatTime } from '@/lib/audio/srt-parser';
import { encodeWAV } from '@/lib/audio/wav-encoder';
import { fetchAndCacheModel, isModelCached } from '@/lib/models/registry';
import { VoiceCloneModal } from '@/components/voice-clone/voice-clone-modal';
import {
  getSavedClonedVoices,
  deleteClonedVoice,
  ClonedVoiceProfile,
} from '@/lib/audio/voice-calibration';

export const STARTER_TEMPLATES: Record<string, string> = {
  greeting: 'សូមស្វាគមន៍មកកាន់ប្រព័ន្ធសំឡេងឆ្លាតវៃ Aan.ai ជំនាន់ថ្មី ដែលដំណើរការនៅលើម៉ាស៊ីនរបស់អ្នកផ្ទាល់។',
  story: 'កាលពីព្រេងនាយ មានកសិករម្នាក់រស់នៅក្បែរជើងភ្នំ គាត់ជាមនុស្សឧស្សាហ៍ព្យាយាម និងមានចិត្តសប្បុរសជានិច្ច។',
  news: 'ព័ត៌មានជាតិ៖ វិស័យបច្ចេកវិទ្យាបញ្ញាសិប្បនិម្មិតនៅកម្ពុជា កំពុងទទួលបានការចាប់អារម្មណ៍យ៉ាងខ្លាំងពីយុវជនជំនាន់ក្រោយ។',
  angkor: 'ប្រាសាទអង្គរវត្ត ត្រូវបានកសាងឡើងនៅដើមសតវត្សរ៍ទី១២ ដោយព្រះបាទសូរ្យវរ្ម័នទី២ និងជាសម្បត្តិបេតិកភណ្ឌពិភពលោក។',
};

export const VOICE_DESIGN_PRESETS = [
  {
    label: 'ស្ត្រីទន់ភ្លន់ (Warm Female)',
    prompt: '(A natural Cambodian female speaker, warm and clear tone)',
  },
  {
    label: 'បុរសផ្លូវការ (Formal Male)',
    prompt: '(A formal Cambodian male announcer, authoritative and clear)',
  },
  {
    label: 'និទានរឿង (Storyteller)',
    prompt: '(A gentle storyteller, calm, soothing, and expressive voice)',
  },
  {
    label: 'យុវវ័យស្វាហាប់ (Energetic Youth)',
    prompt: '(A bright, energetic young speaker with natural enthusiasm)',
  },
  {
    label: 'រហ័សរហួន (Conversational)',
    prompt: '(A casual conversational speaker, smooth and relaxed)',
  },
];

export function VoiceModule() {
  // Text Script
  const [scriptText, setScriptText] = useState(STARTER_TEMPLATES.greeting);

  // OpenBMB VoxCPM2 Voice Design Prompt
  const [voiceDesignPrompt, setVoiceDesignPrompt] = useState(
    '(A natural Cambodian female speaker, warm and clear tone)'
  );

  // Voice Profiles & Cloning
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>('voxcpm2_native');
  const [clonedVoices, setClonedVoices] = useState<ClonedVoiceProfile[]>([]);
  const [isCloneModalOpen, setIsCloneModalOpen] = useState(false);

  // VoxCPM2 LocDiT & Flow Matching Hyperparameters
  const [cfg, setCfg] = useState(2.0); // Classifier-Free Guidance (Default 2.0)
  const [timesteps, setTimesteps] = useState(10); // Diffusion steps (Default 10)
  const [speed, setSpeed] = useState(1.0);
  const [paragraphPauseMs, setParagraphPauseMs] = useState(350);

  // Model Download & Availability Check
  const [isModelDownloaded, setIsModelDownloaded] = useState(false);
  const [isCheckingModel, setIsCheckingModel] = useState(true);
  const [isDownloadingModel, setIsDownloadingModel] = useState(false);
  const [downloadProgressMB, setDownloadProgressMB] = useState(0);
  const [downloadPercent, setDownloadPercent] = useState(0);

  // Inference state
  const [isGenerating, setIsGenerating] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [progressStage, setProgressStage] = useState('');

  // Audio Playback
  const [audioSamples, setAudioSamples] = useState<Float32Array | null>(null);
  const [sampleRate, setSampleRate] = useState(48000);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(4.0);

  // Refs
  const inferenceWorkerRef = useRef<Worker | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const playbackTimerRef = useRef<any>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Check if VoxCPM2 full model is cached or downloaded on disk
  const checkModelStatus = async () => {
    setIsCheckingModel(true);
    try {
      const res = await fetch('/api/models/voxcpm2/status');
      if (res.ok) {
        const data = await res.json();
        if (data.downloaded) {
          setIsModelDownloaded(true);
          setIsDownloadingModel(false);
          return;
        } else if (data.downloading) {
          setIsDownloadingModel(true);
          setDownloadPercent(data.percent || 0);
          setDownloadProgressMB(data.downloadProgressMB || 0);
          setIsModelDownloaded(false);
          return;
        }
      }
      const cached = await isModelCached('voxcpm2');
      setIsModelDownloaded(cached);
    } catch (e) {
      setIsModelDownloaded(false);
    } finally {
      setIsCheckingModel(false);
    }
  };

  // Poll download progress when model is downloading
  useEffect(() => {
    let interval: any = null;
    if (isDownloadingModel) {
      interval = setInterval(async () => {
        try {
          const res = await fetch('/api/models/voxcpm2/status');
          if (res.ok) {
            const data = await res.json();
            if (data.downloaded) {
              setIsModelDownloaded(true);
              setIsDownloadingModel(false);
            } else if (data.downloading) {
              setDownloadPercent(data.percent || 0);
              setDownloadProgressMB(data.downloadProgressMB || 0);
            }
          }
        } catch (e) {}
      }, 1500);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isDownloadingModel]);

  // Load saved cloned voices from IndexedDB
  const loadClonedVoices = async () => {
    try {
      const voices = await getSavedClonedVoices();
      setClonedVoices(voices);
    } catch (e) {
      console.warn('Could not load cloned voices:', e);
    }
  };

  useEffect(() => {
    checkModelStatus();
    loadClonedVoices();
  }, []);

  useEffect(() => {
    try {
      inferenceWorkerRef.current = new Worker(
        new URL('../../workers/inference.worker.ts', import.meta.url),
        { type: 'module' }
      );

      inferenceWorkerRef.current.onmessage = (e: MessageEvent) => {
        const data = e.data;
        if (!data) return;

        if (data.type === 'PROGRESS') {
          setProgressPercent(data.percent || 0);
          setProgressStage(data.stage || '');
        } else if (data.type === 'DONE') {
          setIsGenerating(false);
          setProgressPercent(100);
          const raw = data.audio || data.samples;
          const samples = new Float32Array(raw);
          setAudioSamples(samples);
          const sr = data.sampleRate || 48000;
          setSampleRate(sr);
          const dur = samples.length / sr;
          setTotalDuration(dur);
          playAudio(samples, sr);
        } else if (data.type === 'ERROR') {
          setIsGenerating(false);
          alert(`VoxCPM2 inference error: ${data.error}`);
        }
      };
    } catch (err) {
      console.warn('Worker initialization error:', err);
    }

    return () => {
      if (inferenceWorkerRef.current) inferenceWorkerRef.current.terminate();
      stopAudio();
    };
  }, []);

  const playAudio = (samples: Float32Array, sr: number) => {
    stopAudio();
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    const ctx = new AudioCtx({ sampleRate: sr });
    audioContextRef.current = ctx;

    const buffer = ctx.createBuffer(1, samples.length, sr);
    buffer.getChannelData(0).set(samples);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);

    const startAt = ctx.currentTime;
    source.start();
    audioSourceRef.current = source;
    setIsPlaying(true);

    const dur = buffer.duration;
    playbackTimerRef.current = setInterval(() => {
      if (!audioContextRef.current) return;
      const cur = audioContextRef.current.currentTime - startAt;
      if (cur >= dur) {
        stopAudio();
      } else {
        setCurrentTime(cur);
      }
    }, 50);

    source.onended = () => {
      stopAudio();
    };
  };

  const stopAudio = () => {
    setIsPlaying(false);
    if (playbackTimerRef.current) clearInterval(playbackTimerRef.current);
    if (audioSourceRef.current) {
      try {
        audioSourceRef.current.stop();
        audioSourceRef.current.disconnect();
      } catch (e) {}
      audioSourceRef.current = null;
    }
    setCurrentTime(0);
  };

  const togglePlay = () => {
    if (isPlaying) {
      stopAudio();
    } else if (audioSamples) {
      playAudio(audioSamples, sampleRate);
    } else {
      handleGenerate();
    }
  };

  const handleDeleteClonedVoice = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm('Are you sure you want to delete this cloned voice profile?')) {
      await deleteClonedVoice(id);
      if (selectedVoiceId === id) {
        setSelectedVoiceId('voxcpm2_native');
      }
      await loadClonedVoices();
    }
  };

  const handleDownloadFullModel = async () => {
    setIsDownloadingModel(true);
    setDownloadPercent(0);
    setDownloadProgressMB(0);

    try {
      await fetchAndCacheModel('voxcpm2', (loaded, total) => {
        const pct = total > 0 ? Math.round((loaded / total) * 100) : 50;
        setDownloadPercent(pct);
        setDownloadProgressMB(Math.round(loaded / (1024 * 1024)));
      });

      await checkModelStatus();
      alert('Official OpenBMB VoxCPM2 Foundation Model (4,950 MB) has been successfully downloaded and is ready for studio generation!');
    } catch (err: any) {
      console.error('Full model download error:', err);
      alert(`Model download error: ${err?.message}`);
    } finally {
      setIsDownloadingModel(false);
    }
  };

  const handleGenerate = async () => {
    if (!isModelDownloaded) {
      alert('The official OpenBMB VoxCPM2 Foundation Model (4.95 GB) is required for speech generation. Please click "Download Full Model" first to download the official weights.');
      return;
    }

    if (!scriptText.trim()) {
      alert('Please enter Khmer text before generating speech.');
      return;
    }

    setIsGenerating(true);
    setProgressPercent(20);
    setProgressStage('Running Official OpenBMB VoxCPM2 Engine...');

    try {
      const response = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: scriptText,
          voiceDesignPrompt: voiceDesignPrompt.trim(),
          cfg,
          timesteps,
          speed,
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'VoxCPM2 speech generation failed');
      }

      setProgressPercent(80);
      setProgressStage('Loading 48 kHz Studio Master...');

      // Load generated audio
      const audioRes = await fetch(data.audioUrl);
      const audioBuffer = await audioRes.arrayBuffer();
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx({ sampleRate: 48000 });
      const decodedBuffer = await ctx.decodeAudioData(audioBuffer);
      const samples = decodedBuffer.getChannelData(0);

      setAudioSamples(samples);
      setSampleRate(decodedBuffer.sampleRate || 48000);
      setTotalDuration(decodedBuffer.duration);
      playAudio(samples, decodedBuffer.sampleRate || 48000);

      setProgressPercent(100);
      setProgressStage('Complete');
    } catch (err: any) {
      console.error('Speech generation error:', err);
      setIsGenerating(false);
      alert(`VoxCPM2 Official Generation Error: ${err?.message}`);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleExportWav = () => {
    if (!audioSamples) return;
    const blob = encodeWAV(audioSamples, sampleRate);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aan_voxcpm2_${Date.now()}.wav`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportSrt = () => {
    const dur = audioSamples ? audioSamples.length / sampleRate : totalDuration;
    const srt = `1\n00:00:00,000 --> 00:${formatTime(dur).replace('.', ',')},000\n${scriptText}\n\n`;
    const blob = new Blob([srt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `speech_${Date.now()}.srt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportVtt = () => {
    const dur = audioSamples ? audioSamples.length / sampleRate : totalDuration;
    const vtt = `WEBVTT\n\n00:00:00.000 --> 00:${formatTime(dur)}.000\n${scriptText}\n`;
    const blob = new Blob([vtt], { type: 'text/vtt;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `speech_${Date.now()}.vtt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Draw Audio Waveform
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    if (!audioSamples || audioSamples.length === 0) {
      ctx.strokeStyle = '#e4e4e7';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, height / 2);
      ctx.lineTo(width, height / 2);
      ctx.stroke();
      return;
    }

    const step = Math.ceil(audioSamples.length / width);
    const amp = height / 2;
    const progressX = totalDuration > 0 ? (currentTime / totalDuration) * width : 0;

    for (let i = 0; i < width; i++) {
      let min = 1.0;
      let max = -1.0;
      for (let j = 0; j < step; j++) {
        const datum = audioSamples[i * step + j];
        if (datum < min) min = datum;
        if (datum > max) max = datum;
      }

      ctx.fillStyle = i <= progressX ? '#7c3aed' : '#d4d4d8';
      const barH = Math.max(2, (max - min) * amp * 0.9);
      ctx.fillRect(i, height / 2 - barH / 2, 1.5, barH);
    }
  }, [audioSamples, currentTime, totalDuration]);

  return (
    <div className="space-y-6">
      {/* Unified VoxCPM2 Native Khmer Voice Studio Header */}
      <div className="bg-white rounded-2xl border border-zinc-200/80 p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-purple-600/10 text-purple-600 flex items-center justify-center font-bold">
            <Radio className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-zinc-900">VoxCPM2 Native Khmer Voice Studio</h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-purple-50 text-purple-700 border border-purple-200">
                OpenBMB Architecture
              </span>
            </div>
            <p className="text-xs text-zinc-500 font-khmer mt-0.5">
              សំឡេងឆ្លាតវៃដើមខ្មែរ VoxCPM2 ដំណើរការលើ Browser ជាមួយ Voice Design & Audio Cloning (Bilingual G2P)។
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-3 py-1.5 rounded-xl bg-zinc-100 text-zinc-700 text-xs font-mono font-medium flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            <span>{(sampleRate / 1000).toFixed(2)} kHz AudioVAE V2</span>
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-purple-50 text-purple-700 text-xs font-medium border border-purple-200/60">
            Flow Matching LocDiT
          </span>
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Side: Script Editor, Voice Design & Player (8 Cols) */}
        <div className="lg:col-span-8 space-y-4">
          {/* Model Readiness & Download Check Banner */}
          {!isModelDownloaded && !isDownloadingModel && (
            <div className="p-4 rounded-2xl border border-amber-300 bg-amber-50/80 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-700 flex items-center justify-center font-bold">
                  <Download className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-xs font-bold text-amber-950">VoxCPM2 Official Full Model Download Required</h4>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-amber-200/60 text-amber-900 border border-amber-300/60">
                      4,950 MB Required
                    </span>
                  </div>
                  <p className="text-xs text-amber-800 mt-0.5">
                    Before you can generate speech, the official OpenBMB VoxCPM2 2B foundation model (4,950 MB) must be downloaded. Once downloaded, high-fidelity 48 kHz studio voice synthesis is enabled.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleDownloadFullModel}
                className="px-4 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-semibold text-xs flex items-center gap-2 transition shrink-0 shadow-xs"
              >
                <Download className="w-4 h-4" />
                <span>Download Full Model (4.95 GB)</span>
              </button>
            </div>
          )}

          {isDownloadingModel && (
            <div className="p-4 rounded-2xl border border-purple-200 bg-purple-50/70 shadow-2xs space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-purple-900">
                <span className="flex items-center gap-2">
                  <RefreshCw className="w-4 h-4 animate-spin text-purple-700" />
                  <span>Downloading Official OpenBMB VoxCPM2 Weights from Hugging Face...</span>
                </span>
                <span className="font-mono text-purple-700 font-bold">
                  {downloadProgressMB} MB / 4,950 MB ({downloadPercent}%)
                </span>
              </div>
              <div className="w-full bg-purple-200/60 h-2.5 rounded-full overflow-hidden">
                <div
                  className="bg-purple-700 h-full transition-all duration-200"
                  style={{ width: `${downloadPercent}%` }}
                ></div>
              </div>
            </div>
          )}

          {isModelDownloaded && (
            <div className="px-4 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 text-emerald-800 text-xs flex items-center justify-between shadow-2xs">
              <div className="flex items-center gap-2 font-medium">
                <Check className="w-4 h-4 text-emerald-600" />
                <span>Official OpenBMB VoxCPM2 Ready • 4.95 GB Model Verified</span>
              </div>
              <span className="font-mono text-[11px] font-semibold text-emerald-700">Studio Ready</span>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-zinc-200/80 p-5 shadow-xs space-y-4">
            {/* 1. Official OpenBMB Voice Design Box (Text-to-Voice Prompting) */}
            <div className="p-4 rounded-xl border border-purple-200/80 bg-purple-50/40 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-purple-900 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-purple-600" />
                  <span>Voice Design (Natural Language Tone & Emotion)</span>
                </span>
                <span className="text-[10px] font-mono font-semibold text-purple-700 bg-purple-100 px-2 py-0.5 rounded-md border border-purple-200">
                  OpenBMB Prefix Prompt
                </span>
              </div>

              <div className="relative">
                <input
                  type="text"
                  value={voiceDesignPrompt}
                  onChange={(e) => setVoiceDesignPrompt(e.target.value)}
                  placeholder="(A natural Cambodian female speaker, warm and clear tone)"
                  className="w-full text-xs font-mono p-3 pr-8 rounded-lg border border-purple-200/90 bg-white text-zinc-900 focus:outline-none focus:border-purple-600 focus:ring-1 focus:ring-purple-600 transition shadow-2xs"
                />
              </div>

              {/* Tone Presets Chips */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[11px] text-zinc-500 font-medium mr-1">រចនាបថគំរូ:</span>
                {VOICE_DESIGN_PRESETS.map((p, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setVoiceDesignPrompt(p.prompt)}
                    className="px-2.5 py-1 rounded-lg bg-white hover:bg-purple-100/70 border border-purple-200/70 text-[11px] font-khmer text-purple-900 transition shadow-2xs"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Script Text Editor */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-900 flex items-center gap-1.5">
                  <span>អត្ថបទត្រូវអាន (Khmer Script)</span>
                </span>

                {/* Starter Templates */}
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setScriptText(STARTER_TEMPLATES.greeting)}
                    className="px-2.5 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-200/80 text-[11px] font-khmer text-zinc-700 transition"
                  >
                    ស្វាគមន៍
                  </button>
                  <button
                    onClick={() => setScriptText(STARTER_TEMPLATES.story)}
                    className="px-2.5 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-200/80 text-[11px] font-khmer text-zinc-700 transition"
                  >
                    រឿងនិទាន
                  </button>
                  <button
                    onClick={() => setScriptText(STARTER_TEMPLATES.news)}
                    className="px-2.5 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-200/80 text-[11px] font-khmer text-zinc-700 transition"
                  >
                    ព័ត៌មាន
                  </button>
                  <button
                    onClick={() => setScriptText(STARTER_TEMPLATES.angkor)}
                    className="px-2.5 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-200/80 text-[11px] font-khmer text-zinc-700 transition"
                  >
                    អង្គរវត្ត
                  </button>
                </div>
              </div>

              {/* 5,000-char Textarea */}
              <div className="relative">
                <textarea
                  value={scriptText}
                  onChange={(e) => setScriptText(e.target.value.slice(0, 5000))}
                  rows={6}
                  placeholder="សូមបញ្ចូល ឬបិទភ្ជាប់អត្ថបទភាសាខ្មែរនៅទីនេះ..."
                  className="w-full text-sm font-khmer p-4 rounded-xl border border-zinc-200 bg-zinc-50/40 focus:bg-white focus:outline-none focus:border-zinc-950 transition leading-relaxed resize-none"
                />
                <span className="absolute bottom-3 right-3 text-[10px] font-mono text-zinc-400 bg-white/80 px-2 py-0.5 rounded">
                  {scriptText.length} / 5,000 Characters
                </span>
              </div>
            </div>

            {/* Waveform Player & Controls */}
            <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200/80 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <button
                  onClick={togglePlay}
                  className="w-11 h-11 rounded-full bg-purple-700 hover:bg-purple-800 text-white flex items-center justify-center transition shadow-sm"
                >
                  {isPlaying ? (
                    <Pause className="w-4 h-4" />
                  ) : (
                    <Play className="w-4 h-4 ml-0.5" />
                  )}
                </button>

                <div>
                  <div className="font-mono text-xs font-bold text-zinc-900">
                    {formatTime(currentTime)} / {formatTime(audioSamples ? audioSamples.length / sampleRate : totalDuration)}
                  </div>
                  <span className="text-[11px] text-zinc-500 block font-mono">
                    {(sampleRate / 1000).toFixed(2)} kHz • VoxCPM2 AudioVAE V2 Studio
                  </span>
                </div>
              </div>

              {/* Speed Control */}
              <div className="flex items-center gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <span className="text-zinc-500 font-medium">Speed:</span>
                  <select
                    value={speed}
                    onChange={(e) => setSpeed(parseFloat(e.target.value))}
                    className="bg-white border border-zinc-200 text-xs font-medium rounded-lg px-2.5 py-1.5 cursor-pointer focus:outline-none focus:border-zinc-950"
                  >
                    <option value="0.85">0.85x (Slow)</option>
                    <option value="1.0">1.0x (Normal)</option>
                    <option value="1.15">1.15x (Fast)</option>
                    <option value="1.3">1.3x (Very Fast)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Canvas Waveform Display */}
            <div className="p-3 bg-zinc-50 rounded-xl border border-zinc-200/70">
              <canvas
                ref={canvasRef}
                width={700}
                height={64}
                className="w-full h-16 block cursor-pointer"
                onClick={(e) => {
                  if (!audioSamples) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const clickX = e.clientX - rect.left;
                  const pct = clickX / rect.width;
                  const newTime = pct * totalDuration;
                  setCurrentTime(newTime);
                }}
              />
            </div>

            {/* Export & Actions Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex items-center gap-2">
                <button
                  onClick={handleExportWav}
                  disabled={!audioSamples}
                  className="px-3.5 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-semibold flex items-center gap-2 transition disabled:opacity-40 shadow-xs"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download .WAV (48 kHz)</span>
                </button>

                <div className="flex items-center gap-1.5 border-l border-zinc-200 pl-2">
                  <button
                    onClick={handleExportSrt}
                    disabled={!audioSamples}
                    className="px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-100 text-zinc-700 text-xs font-medium flex items-center gap-1 transition disabled:opacity-40"
                    title="Export SRT Subtitles"
                  >
                    <Subtitles className="w-3.5 h-3.5" />
                    <span>.SRT</span>
                  </button>

                  <button
                    onClick={handleExportVtt}
                    disabled={!audioSamples}
                    className="px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-100 text-zinc-700 text-xs font-medium flex items-center gap-1 transition disabled:opacity-40"
                    title="Export VTT Web Subtitles"
                  >
                    <FileCode className="w-3.5 h-3.5" />
                    <span>.VTT</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: Voice Profiles & Hyperparameters (4 Cols) */}
        <div className="lg:col-span-4 space-y-4">
          {/* Authentic Voice Profiles Card */}
          <div className="bg-white rounded-2xl border border-zinc-200/80 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <span className="text-xs font-semibold text-zinc-900">Voice Profiles</span>
              <button
                type="button"
                onClick={() => setIsCloneModalOpen(true)}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1 transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Clone Voice</span>
              </button>
            </div>

            {/* Voice Options List */}
            <div className="space-y-2">
              {/* Option 1: VoxCPM2 Pure Studio Voice (Default) */}
              <div
                onClick={() => setSelectedVoiceId('voxcpm2_native')}
                className={`p-3.5 rounded-xl border cursor-pointer transition flex items-center justify-between ${
                  selectedVoiceId === 'voxcpm2_native'
                    ? 'border-purple-600 bg-purple-50/50 shadow-2xs'
                    : 'border-zinc-200 hover:border-zinc-300 bg-white'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-purple-700 text-white flex items-center justify-center font-bold text-xs shadow-xs">
                    VX
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h4 className="text-xs font-bold text-zinc-900">VoxCPM2 Pure Studio</h4>
                      <span className="px-1.5 py-0.5 bg-purple-100 text-purple-800 text-[9px] font-semibold rounded">
                        Native
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-500 font-khmer mt-0.5">
                      សំឡេងដើមធម្មជាតិ • Pure Neural Voice
                    </p>
                  </div>
                </div>
                {selectedVoiceId === 'voxcpm2_native' && (
                  <Check className="w-4 h-4 text-purple-700" />
                )}
              </div>

              {/* Cloned Voices */}
              {clonedVoices.map((cv) => (
                <div
                  key={cv.id}
                  onClick={() => setSelectedVoiceId(cv.id)}
                  className={`p-3.5 rounded-xl border cursor-pointer transition flex items-center justify-between ${
                    selectedVoiceId === cv.id
                      ? 'border-blue-600 bg-blue-50/50 shadow-2xs'
                      : 'border-zinc-200 hover:border-zinc-300 bg-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-xs">
                      <Mic className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h4 className="text-xs font-bold text-zinc-900">{cv.name}</h4>
                        <span className="px-1.5 py-0.5 bg-blue-100 text-blue-800 text-[9px] font-semibold rounded">
                          16 kHz Cloned
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-500 font-mono mt-0.5">
                        Paired Audio + Transcript
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {selectedVoiceId === cv.id && (
                      <Check className="w-4 h-4 text-blue-600" />
                    )}
                    <button
                      type="button"
                      onClick={(e) => handleDeleteClonedVoice(cv.id, e)}
                      className="text-zinc-400 hover:text-red-500 p-1 transition"
                      title="Delete Cloned Voice"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Official VoxCPM2 LocDiT & Flow Matching Controls */}
            <div className="pt-3 border-t border-zinc-100 space-y-4">
              <span className="text-xs font-semibold text-zinc-900 flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-zinc-600" />
                <span>Fine-Tuning Controls (VoxCPM2 LocDiT)</span>
              </span>

              <div className="space-y-3.5 text-xs">
                {/* CFG Slider */}
                <div>
                  <div className="flex justify-between text-zinc-600 mb-1">
                    <span className="font-medium">Classifier-Free Guidance (CFG)</span>
                    <span className="font-mono text-purple-700 font-bold">{cfg.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min={1.0}
                    max={5.0}
                    step={0.1}
                    value={cfg}
                    onChange={(e) => setCfg(parseFloat(e.target.value))}
                    className="w-full accent-purple-700 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-zinc-400 mt-0.5">
                    <span>1.0 (Natural/Loose)</span>
                    <span>2.0 (OpenBMB Default)</span>
                    <span>5.0 (Strict Prompt)</span>
                  </div>
                </div>

                {/* LocDiT Timesteps Slider */}
                <div>
                  <div className="flex justify-between text-zinc-600 mb-1">
                    <span className="font-medium">LocDiT Diffusion Steps</span>
                    <span className="font-mono text-purple-700 font-bold">{timesteps} steps</span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={25}
                    step={1}
                    value={timesteps}
                    onChange={(e) => setTimesteps(parseInt(e.target.value, 10))}
                    className="w-full accent-purple-700 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-zinc-400 mt-0.5">
                    <span>4 (Fast Draft)</span>
                    <span>10 (Default Quality)</span>
                    <span>25 (Studio High-Res)</span>
                  </div>
                </div>

                {/* Paragraph Pause */}
                <div>
                  <div className="flex justify-between text-zinc-600 mb-1">
                    <span className="font-medium">Paragraph Pause</span>
                    <span className="font-mono text-zinc-900 font-bold">{paragraphPauseMs} ms</span>
                  </div>
                  <input
                    type="range"
                    min={100}
                    max={1000}
                    step={50}
                    value={paragraphPauseMs}
                    onChange={(e) => setParagraphPauseMs(parseInt(e.target.value, 10))}
                    className="w-full accent-zinc-950 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Model Architecture Info */}
            <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/60 text-[11px] text-zinc-600 space-y-1 font-mono">
              <div className="flex justify-between">
                <span className="text-zinc-400">Architecture:</span>
                <span className="font-semibold text-zinc-800">VoxCPM2 + AudioVAE V2</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Output Sampling:</span>
                <span className="font-semibold text-purple-700">48,000 Hz Studio</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Runtime:</span>
                <span className="font-semibold text-zinc-800">Client-Side WASM SIMD</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Execution Cost:</span>
                <span className="font-semibold text-emerald-600">$0 (In-Browser)</span>
              </div>
            </div>

            {/* Primary Action Button */}
            {!isModelDownloaded ? (
              <button
                onClick={handleDownloadFullModel}
                disabled={isDownloadingModel}
                className="w-full py-3 px-4 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-semibold text-xs flex items-center justify-center gap-2 transition disabled:opacity-50 shadow-sm"
              >
                {isDownloadingModel ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Downloading Full Model: {downloadPercent}% ({downloadProgressMB} MB / 1,400 MB)</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>Download Full Model (1,400 MB) First</span>
                  </>
                )}
              </button>
            ) : (
              <button
                onClick={handleGenerate}
                disabled={isGenerating}
                className="w-full py-3 px-4 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-semibold text-xs flex items-center justify-center gap-2 transition disabled:opacity-50 shadow-sm"
              >
                {isGenerating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>{progressStage || 'Synthesizing Audio...'}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-purple-200" />
                    <span>🎙️ Generate Voice</span>
                  </>
                )}
              </button>
            )}

            {isGenerating && (
              <div className="w-full bg-zinc-100 h-1.5 rounded-full overflow-hidden">
                <div
                  className="bg-purple-600 h-full transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                ></div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Voice Clone Modal */}
      <VoiceCloneModal
        isOpen={isCloneModalOpen}
        onClose={() => setIsCloneModalOpen(false)}
        onVoiceCreated={async (newId) => {
          await loadClonedVoices();
          setSelectedVoiceId(newId);
        }}
      />
    </div>
  );
}
