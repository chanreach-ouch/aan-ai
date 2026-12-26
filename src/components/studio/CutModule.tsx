'use client';

import React, { useState, useRef } from 'react';
import {
  UploadCloud,
  Scissors,
  Play,
  Pause,
  Download,
  RotateCcw,
  Sparkles,
  Film,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import { formatTime } from '@/lib/audio/srt-parser';
import { trimVideo } from '@/lib/video/ffmpeg';

export function CutModule() {
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  // Range Trim Markers
  const [markIn, setMarkIn] = useState(0);
  const [markOut, setMarkOut] = useState(10);

  // Processing state
  const [isTrimming, setIsTrimming] = useState(false);
  const [trimProgress, setTrimProgress] = useState(0);
  const [trimmedBlob, setTrimmedBlob] = useState<Blob | null>(null);
  const [trimmedUrl, setTrimmedUrl] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (videoUrl) URL.revokeObjectURL(videoUrl);
    if (trimmedUrl) URL.revokeObjectURL(trimmedUrl);

    setVideoFile(file);
    const url = URL.createObjectURL(file);
    setVideoUrl(url);
    setTrimmedBlob(null);
    setTrimmedUrl(null);
    setCurrentTime(0);
  };

  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      const dur = videoRef.current.duration;
      setDuration(dur);
      setMarkIn(0);
      setMarkOut(Math.min(dur, Math.max(5, dur * 0.5)));
    }
  };

  const handleSetMarkIn = () => {
    if (currentTime < markOut) {
      setMarkIn(currentTime);
    }
  };

  const handleSetMarkOut = () => {
    if (currentTime > markIn) {
      setMarkOut(currentTime);
    }
  };

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      videoRef.current.play();
      setIsPlaying(true);
    }
  };

  const handlePerformTrim = async () => {
    if (!videoFile) return;

    setIsTrimming(true);
    setTrimProgress(10);

    try {
      const blob = await trimVideo(videoFile, markIn, markOut, (pct) => {
        setTrimProgress(pct);
      });

      setTrimmedBlob(blob);
      const outUrl = URL.createObjectURL(blob);
      setTrimmedUrl(outUrl);
      setIsTrimming(false);
    } catch (err: any) {
      console.error('Video trim error:', err);
      setIsTrimming(false);
      alert(`Trimming error: ${err?.message}`);
    }
  };

  const handleDownloadTrimmed = () => {
    if (!trimmedUrl) return;
    const a = document.createElement('a');
    a.href = trimmedUrl;
    a.download = `cut_${videoFile?.name || 'video'}.mp4`;
    a.click();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-zinc-200/80 p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono text-zinc-400 font-semibold uppercase tracking-wider">
              Studio Module
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              Lossless WebAssembly Trimmer
            </span>
          </div>
          <h2 className="text-xl font-bold text-zinc-900 mt-1">Instant In-Browser Video Trimmer (Cut)</h2>
          <p className="text-xs text-zinc-500 mt-1 font-khmer">
            កាត់តវីដេអូកម្រិតខ្ពស់ដោយមិនបាច់ Re-encode តាមរយៈ FFmpeg WebAssembly (លឿន និងរក្សាគុណភាពដើម 100%)។
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Video Player & Controls (8 Cols) */}
        <div className="lg:col-span-8 space-y-4">
          <div className="bg-white rounded-2xl border border-zinc-200/80 p-5 shadow-xs space-y-4">
            {!videoUrl ? (
              <label className="border-2 border-dashed border-zinc-200 hover:border-zinc-400 rounded-xl p-16 flex flex-col items-center justify-center cursor-pointer transition bg-zinc-50/50 hover:bg-zinc-50">
                <Film className="w-12 h-12 text-zinc-400 mb-3" />
                <span className="text-sm font-semibold text-zinc-800">Upload Video (.mp4, .mov, .webm)</span>
                <span className="text-xs text-zinc-400 mt-1">Zero cloud uploads — 100% on your device</span>
                <input
                  type="file"
                  accept="video/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            ) : (
              <div className="space-y-4">
                <div className="relative rounded-xl overflow-hidden bg-black aspect-video max-h-[420px] flex items-center justify-center">
                  <video
                    ref={videoRef}
                    src={videoUrl}
                    onTimeUpdate={(e) => setCurrentTime((e.target as HTMLVideoElement).currentTime)}
                    onLoadedMetadata={handleLoadedMetadata}
                    onPlay={() => setIsPlaying(true)}
                    onPause={() => setIsPlaying(false)}
                    className="w-full h-full object-contain"
                  />
                </div>

                {/* Timeline Scrub Slider */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between font-mono text-xs text-zinc-500">
                    <span>{formatTime(currentTime)}</span>
                    <span className="text-zinc-400">{formatTime(duration)}</span>
                  </div>

                  <input
                    type="range"
                    min={0}
                    max={duration || 100}
                    step={0.01}
                    value={currentTime}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      setCurrentTime(val);
                      if (videoRef.current) videoRef.current.currentTime = val;
                    }}
                    className="w-full h-2 bg-zinc-100 rounded-lg appearance-none cursor-pointer accent-zinc-950"
                  />
                </div>

                {/* Mark In & Mark Out Controls */}
                <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200/80 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={togglePlay}
                      className="w-10 h-10 rounded-full bg-zinc-950 text-white flex items-center justify-center hover:bg-zinc-800 transition"
                    >
                      {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                    </button>

                    <div className="h-6 w-px bg-zinc-200 mx-1"></div>

                    <button
                      onClick={handleSetMarkIn}
                      className="px-3 py-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-100 text-xs font-semibold text-zinc-800 transition flex items-center gap-1.5"
                    >
                      <span>[ Mark In</span>
                      <span className="font-mono text-zinc-500">({formatTime(markIn)})</span>
                    </button>

                    <button
                      onClick={handleSetMarkOut}
                      className="px-3 py-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-100 text-xs font-semibold text-zinc-800 transition flex items-center gap-1.5"
                    >
                      <span>Mark Out ]</span>
                      <span className="font-mono text-zinc-500">({formatTime(markOut)})</span>
                    </button>
                  </div>

                  <div className="text-xs font-mono text-zinc-700 bg-white px-3 py-1.5 rounded-lg border border-zinc-200">
                    Duration: <span className="font-bold">{(markOut - markIn).toFixed(2)}s</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Export & Details (4 Cols) */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white rounded-2xl border border-zinc-200/80 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <span className="text-xs font-semibold text-zinc-900">Trim Specifications</span>
              <span className="text-[10px] font-mono text-zinc-400">Stream Copy Mode</span>
            </div>

            <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-100 text-xs space-y-2">
              <div className="flex justify-between text-zinc-500">
                <span>Start Time</span>
                <span className="font-mono font-medium text-zinc-900">{formatTime(markIn)}</span>
              </div>
              <div className="flex justify-between text-zinc-500">
                <span>End Time</span>
                <span className="font-mono font-medium text-zinc-900">{formatTime(markOut)}</span>
              </div>
              <div className="flex justify-between text-zinc-500">
                <span>Output Length</span>
                <span className="font-mono font-bold text-emerald-600">
                  {(markOut - markIn).toFixed(2)}s
                </span>
              </div>
              <div className="flex justify-between text-zinc-500">
                <span>Codec Strategy</span>
                <span className="font-mono text-zinc-800">Copy (0 Quality Loss)</span>
              </div>
            </div>

            <button
              onClick={handlePerformTrim}
              disabled={!videoFile || isTrimming}
              className="w-full py-3 px-4 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white font-semibold text-xs flex items-center justify-center gap-2 transition disabled:opacity-50 shadow-sm"
            >
              {isTrimming ? (
                <>
                  <Scissors className="w-4 h-4 animate-spin" />
                  <span>Trimming Video ({trimProgress}%)...</span>
                </>
              ) : (
                <>
                  <Scissors className="w-4 h-4 text-emerald-400" />
                  <span>Cut & Trim Video (WASM)</span>
                </>
              )}
            </button>

            {trimmedUrl && (
              <div className="pt-2 border-t border-zinc-100 space-y-3">
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 font-medium">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>បានកាត់តវីដេអូរួចរាល់ដោយជោគជ័យ!</span>
                </div>

                <button
                  onClick={handleDownloadTrimmed}
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center justify-center gap-2 transition shadow-xs"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Trimmed Video (.mp4)</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

