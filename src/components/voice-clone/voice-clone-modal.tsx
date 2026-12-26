'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  Mic,
  Square,
  Check,
  AlertCircle,
  X,
  Volume2,
  Sparkles,
  Loader2,
  Circle,
} from 'lucide-react';
import {
  extractVoiceEmbeddingFromAudio,
  saveClonedVoice,
  ClonedVoiceProfile,
  resampleTo16kHz,
  VOXCPM2_CALIBRATION_PROMPT,
} from '@/lib/audio/voice-calibration';

interface VoiceCloneModalProps {
  isOpen: boolean;
  onClose: () => void;
  onVoiceCreated: (newVoiceId: string) => void;
}

export function VoiceCloneModal({
  isOpen,
  onClose,
  onVoiceCreated,
}: VoiceCloneModalProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [secondsRemaining, setSecondsRemaining] = useState(10);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [voiceName, setVoiceName] = useState('My Cloned Voice (សំឡេងផ្ទាល់ខ្លួន)');
  const [isProcessing, setIsProcessing] = useState(false);
  const [volumeLevel, setVolumeLevel] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<any>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !isRecording && !isProcessing) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isRecording, isProcessing, onClose]);

  useEffect(() => {
    if (!isOpen) {
      stopTracks();
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      setAudioBlob(null);
      setAudioUrl(null);
      setIsRecording(false);
      setSecondsRemaining(10);
      setErrorMessage(null);
    }
  }, [isOpen]);

  const stopTracks = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
  };

  const startRecording = async () => {
    setErrorMessage(null);
    audioChunksRef.current = [];
    setAudioBlob(null);
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          channelCount: 1,
        },
      });
      mediaStreamRef.current = stream;

      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx();
      audioContextRef.current = ctx;

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      analyserRef.current = analyser;

      const data = new Uint8Array(analyser.frequencyBinCount);
      const updateMeter = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = sum / data.length;
        setVolumeLevel(Math.min(100, Math.round((avg / 128) * 100)));
        animFrameRef.current = requestAnimationFrame(updateMeter);
      };
      updateMeter();

      const mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const fullBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        setAudioBlob(fullBlob);
        setAudioUrl(URL.createObjectURL(fullBlob));
        stopTracks();
        if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
        setVolumeLevel(0);
      };

      mediaRecorder.start(250);
      setIsRecording(true);
      setSecondsRemaining(10);

      let timeLeft = 10;
      timerIntervalRef.current = setInterval(() => {
        timeLeft -= 1;
        setSecondsRemaining(timeLeft);
        if (timeLeft <= 0) {
          stopRecording();
        }
      }, 1000);
    } catch (err: any) {
      console.error('Microphone access denied:', err);
      setErrorMessage('Microphone access denied. Please allow microphone permissions in your browser.');
      setIsRecording(false);
    }
  };

  const stopRecording = () => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const toggleRecording = () => {
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  };

  const handleSaveAndApply = async () => {
    if (!audioBlob) return;
    setIsProcessing(true);
    setErrorMessage(null);

    try {
      const arrayBuffer = await audioBlob.arrayBuffer();
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx({ sampleRate: 24000 });
      const decoded = await ctx.decodeAudioData(arrayBuffer);

      const monoSamples = new Float32Array(decoded.length);
      const ch0 = decoded.getChannelData(0);
      for (let i = 0; i < decoded.length; i++) {
        monoSamples[i] = ch0[i];
      }

      let rms = 0;
      for (let i = 0; i < monoSamples.length; i++) {
        rms += monoSamples[i] * monoSamples[i];
      }
      rms = Math.sqrt(rms / monoSamples.length);

      if (rms < 0.005) {
        setErrorMessage('Recorded audio volume is too low or silent. Please speak clearly into the microphone.');
        setIsProcessing(false);
        return;
      }

      const embedding = extractVoiceEmbeddingFromAudio(monoSamples, decoded.sampleRate || 24000);
      const referenceAudio16k = resampleTo16kHz(monoSamples, decoded.sampleRate || 24000);

      const newId = `custom_voice_${Date.now()}`;
      const profile: ClonedVoiceProfile = {
        id: newId,
        name: voiceName.trim() || 'My Cloned Voice',
        gender: 'custom',
        createdAt: Date.now(),
        referenceAudio16k,
        referencePromptText: VOXCPM2_CALIBRATION_PROMPT,
        embedding,
        sampleRate: 16000,
        durationSeconds: referenceAudio16k.length / 16000,
      };

      await saveClonedVoice(profile);
      onVoiceCreated(newId);
      onClose();
    } catch (err: any) {
      console.error('Error calibrating voice:', err);
      setErrorMessage(err?.message || 'Error creating voice embedding profile');
    } finally {
      setIsProcessing(false);
    }
  };

  if (!isOpen) return null;

  const progressPercent = Math.min(100, Math.max(0, (10 - secondsRemaining) * 10));
  const timeFormatted = `00:0${Math.min(9, Math.max(0, 10 - secondsRemaining))} / 00:10`;

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 transition-opacity animate-in fade-in">
      <div className="bg-white rounded-2xl border border-zinc-200 max-w-lg w-full p-6 relative shadow-2xl space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse"></span>
            <h3 className="text-sm font-semibold text-zinc-900">Zero-Shot Speaker Enrollment</h3>
          </div>
          <button
            onClick={onClose}
            disabled={isRecording || isProcessing}
            className="text-zinc-400 hover:text-zinc-600 transition p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Guidance */}
        <p className="text-xs text-zinc-500 font-khmer leading-relaxed">
          សូមអានឃ្លាគំរូខាងក្រោមដោយសំឡេងធម្មជាតិ។ ប្រព័ន្ធនឹងថតសំឡេង ១០ វិនាទី និងទាញយក Speaker Embedding Vector (80 KB) ផ្ទាល់លើឧបករណ៍របស់អ្នក។
        </p>

        {/* Standard Prompt */}
        <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200/80 text-zinc-800 font-khmer text-sm leading-relaxed">
          «ការអភិវឌ្ឍបច្ចេកវិទ្យាបញ្ញាសិប្បនិម្មិតនៅកម្ពុជា កំពុងតែមានការរីកចម្រើនយ៉ាងឆាប់រហ័ស ទាំងផ្នែកអប់រំ និងការងារអាជីវកម្មប្រចាំថ្ងៃ។»
        </div>

        {/* Name input */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-zinc-700">Voice Profile Name (ឈ្មោះសំឡេង)</label>
          <input
            type="text"
            value={voiceName}
            onChange={(e) => setVoiceName(e.target.value)}
            disabled={isRecording || isProcessing}
            className="w-full bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-2 text-xs font-khmer text-zinc-800 focus:outline-none focus:border-zinc-400"
            placeholder="ឈ្មោះកម្រងសំឡេងរបស់អ្នក..."
          />
        </div>

        {/* Mic VU Visualizer */}
        <div className="p-3.5 bg-zinc-50 rounded-xl border border-zinc-200/80 space-y-2">
          <div className="flex items-center justify-between text-[11px] text-zinc-500 font-mono">
            <span className="flex items-center gap-1.5">
              <span className={`w-1.5 h-1.5 rounded-full ${isRecording ? 'bg-red-500 animate-ping' : 'bg-emerald-500'}`}></span>
              {isRecording ? `Recording (${volumeLevel}%)` : audioBlob ? '10s Audio Ready' : 'Target: -18 dB RMS'}
            </span>
            <span className="font-bold text-zinc-800">{timeFormatted}</span>
          </div>

          <div className="w-full bg-zinc-200 h-2 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-200 rounded-full ${isRecording ? 'bg-red-500' : 'bg-zinc-950'}`}
              style={{ width: `${progressPercent}%` }}
            ></div>
          </div>
        </div>

        {/* Audio playback preview if recorded */}
        {audioUrl && !isRecording && (
          <div className="flex items-center justify-between p-2.5 bg-zinc-50 border border-zinc-200/80 rounded-xl">
            <span className="text-xs text-zinc-600 font-khmer flex items-center gap-1.5">
              <Volume2 className="w-4 h-4 text-zinc-700" /> ស្តាប់សំឡេងដែលបានថត
            </span>
            <audio src={audioUrl} controls className="h-7 max-w-[200px]" />
          </div>
        )}

        {errorMessage && (
          <div className="flex items-center gap-2 p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-600 text-xs font-khmer">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center justify-between pt-2">
          <button
            onClick={toggleRecording}
            disabled={isProcessing}
            className={`text-xs font-medium px-4 py-2.5 rounded-lg text-white flex items-center gap-2 transition shadow-xs ${
              isRecording ? 'bg-red-600 hover:bg-red-700' : 'bg-zinc-950 hover:bg-zinc-800'
            }`}
          >
            {isRecording ? (
              <>
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Stop Recording</span>
              </>
            ) : (
              <>
                <span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block"></span>
                <span>{audioBlob ? 'Re-record 10s' : 'Start 10s Calibration'}</span>
              </>
            )}
          </button>

          <button
            onClick={handleSaveAndApply}
            disabled={!audioBlob || isRecording || isProcessing}
            className={`text-xs font-medium px-4 py-2.5 rounded-lg bg-blue-600 text-white transition flex items-center gap-1.5 shadow-xs ${
              !audioBlob || isRecording || isProcessing
                ? 'opacity-40 cursor-not-allowed'
                : 'hover:bg-blue-700'
            }`}
          >
            {isProcessing ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Extracting 80KB Vector...</span>
              </>
            ) : (
              <>
                <Check className="w-4 h-4 stroke-[2.5]" />
                <span>Save Voice Profile</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
