'use client';

import React, { useEffect, useRef, useState } from 'react';
import WaveSurfer from 'wavesurfer.js';
import {
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Download,
  ZoomIn,
  ZoomOut,
  Radio,
} from 'lucide-react';
import { encodeWAV } from '@/lib/audio/wav-encoder';

interface AudioPlayerProps {
  audioSamples: Float32Array | null;
  sampleRate?: number;
  onTimeUpdate?: (currentTime: number) => void;
  seekTime?: number | null;
}

export function AudioPlayer({
  audioSamples,
  sampleRate = 24000,
  onTimeUpdate,
  seekTime,
}: AudioPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const wavesurferRef = useRef<WaveSurfer | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(50);
  const [audioBlobUrl, setAudioBlobUrl] = useState<string | null>(null);

  // Initialize or re-render WaveSurfer when audio samples change
  useEffect(() => {
    if (!containerRef.current || !audioSamples || audioSamples.length === 0) return;

    if (wavesurferRef.current) {
      wavesurferRef.current.destroy();
      wavesurferRef.current = null;
    }

    const wavBlob = encodeWAV(audioSamples, sampleRate);
    const url = URL.createObjectURL(wavBlob);
    setAudioBlobUrl(url);

    const ws = WaveSurfer.create({
      container: containerRef.current,
      waveColor: '#334155',
      progressColor: '#10b981',
      cursorColor: '#34d399',
      cursorWidth: 2,
      barWidth: 3,
      barGap: 2,
      barRadius: 3,
      height: 72,
      normalize: true,
      minPxPerSec: zoomLevel,
      url: url,
    });

    ws.on('ready', () => {
      setDuration(ws.getDuration());
      ws.setVolume(volume);
    });

    ws.on('timeupdate', (time) => {
      setCurrentTime(time);
      if (onTimeUpdate) onTimeUpdate(time);
    });

    ws.on('play', () => setIsPlaying(true));
    ws.on('pause', () => setIsPlaying(false));
    ws.on('finish', () => {
      setIsPlaying(false);
      setCurrentTime(0);
    });

    wavesurferRef.current = ws;

    return () => {
      ws.destroy();
      URL.revokeObjectURL(url);
    };
  }, [audioSamples, sampleRate]);

  // Handle seeking from outside (e.g. clicking an SRT cue)
  useEffect(() => {
    if (seekTime !== null && seekTime !== undefined && wavesurferRef.current && duration > 0) {
      wavesurferRef.current.setTime(seekTime);
    }
  }, [seekTime]);

  const togglePlayPause = () => {
    if (wavesurferRef.current) {
      wavesurferRef.current.playPause();
    }
  };

  const handleRestart = () => {
    if (wavesurferRef.current) {
      wavesurferRef.current.seekTo(0);
      wavesurferRef.current.play();
    }
  };

  const handleVolumeChange = (newVol: number) => {
    setVolume(newVol);
    if (wavesurferRef.current) {
      wavesurferRef.current.setVolume(isMuted ? 0 : newVol);
    }
  };

  const toggleMute = () => {
    if (wavesurferRef.current) {
      const nextMute = !isMuted;
      setIsMuted(nextMute);
      wavesurferRef.current.setVolume(nextMute ? 0 : volume);
    }
  };

  const handleZoom = (delta: number) => {
    const nextZoom = Math.max(10, Math.min(200, zoomLevel + delta));
    setZoomLevel(nextZoom);
    if (wavesurferRef.current) {
      wavesurferRef.current.zoom(nextZoom);
    }
  };

  const handleDownloadWav = () => {
    if (!audioBlobUrl) return;
    const a = document.createElement('a');
    a.href = audioBlobUrl;
    a.download = `aan_khmer_audio_${Date.now()}.wav`;
    a.click();
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    const ms = Math.floor((secs % 1) * 10);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${ms}`;
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-xl space-y-3 font-khmer">
      {/* Waveform Canvas Container */}
      <div className="bg-slate-950/80 rounded-lg p-3 border border-slate-800/80 relative">
        {!audioSamples && (
          <div className="h-[72px] flex items-center justify-center text-slate-500 text-xs">
            <Radio className="w-4 h-4 mr-2 opacity-50" />
            ទម្រង់រលកសំឡេងនឹងបង្ហាញនៅទីនេះបន្ទាប់ពីការបង្កើត (Ready for Synthesis)
          </div>
        )}
        <div ref={containerRef} className={`${!audioSamples ? 'hidden' : 'block'} w-full`} />
      </div>

      {/* Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        {/* Playback Buttons */}
        <div className="flex items-center space-x-2">
          <button
            onClick={togglePlayPause}
            disabled={!audioSamples}
            className={`w-9 h-9 rounded-full flex items-center justify-center transition ${
              !audioSamples
                ? 'bg-slate-800 text-slate-600 cursor-not-allowed'
                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-md shadow-emerald-500/20 active:scale-95'
            }`}
          >
            {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
          </button>

          <button
            onClick={handleRestart}
            disabled={!audioSamples}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-750 text-slate-300 disabled:opacity-40 transition"
            title="Replay from start"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          {/* Time Counter */}
          <div className="font-mono text-slate-300 bg-slate-950 px-2.5 py-1.5 rounded-lg border border-slate-800 text-xs">
            <span className="text-emerald-400 font-bold">{formatTime(currentTime)}</span>
            <span className="text-slate-600 mx-1">/</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        {/* Zoom Controls */}
        <div className="flex items-center space-x-1 bg-slate-950 px-2 py-1 rounded-lg border border-slate-800">
          <button
            onClick={() => handleZoom(-20)}
            disabled={!audioSamples}
            className="p-1 text-slate-400 hover:text-slate-200 disabled:opacity-30"
            title="Zoom Out Waveform"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-[10px] text-slate-500 font-mono px-1">ZOOM</span>
          <button
            onClick={() => handleZoom(20)}
            disabled={!audioSamples}
            className="p-1 text-slate-400 hover:text-slate-200 disabled:opacity-30"
            title="Zoom In Waveform"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Volume & Download */}
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-1.5">
            <button onClick={toggleMute} className="text-slate-400 hover:text-slate-200">
              {isMuted || volume === 0 ? (
                <VolumeX className="w-4 h-4 text-rose-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-slate-300" />
              )}
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={isMuted ? 0 : volume}
              onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
              className="w-16 h-1 accent-emerald-500 bg-slate-800 rounded appearance-none cursor-pointer"
            />
          </div>

          <button
            onClick={handleDownloadWav}
            disabled={!audioSamples}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border transition ${
              !audioSamples
                ? 'bg-slate-800/40 text-slate-600 border-slate-800 cursor-not-allowed'
                : 'bg-slate-800 hover:bg-slate-700 text-emerald-400 border-slate-700 active:scale-95'
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            <span className="font-semibold text-xs">ទាញយក .WAV</span>
          </button>
        </div>
      </div>
    </div>
  );
}
