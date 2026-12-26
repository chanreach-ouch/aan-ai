'use client';

import React, { useState, useEffect } from 'react';
import {
  Film,
  Type,
  Layout,
  Palette,
  Upload,
  Sparkles,
  Maximize2,
  SlidersHorizontal,
} from 'lucide-react';
import { SubtitleCue } from '@/lib/audio/srt-parser';

interface SubtitlePreviewProps {
  cues: SubtitleCue[];
  currentTime: number;
  duration?: number;
}

export function SubtitlePreview({ cues, currentTime, duration = 0 }: SubtitlePreviewProps) {
  const [backgroundType, setBackgroundType] = useState<'gradient-dark' | 'gradient-emerald' | 'gradient-indigo' | 'video'>('gradient-dark');
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [fontSize, setFontSize] = useState<'sm' | 'md' | 'lg' | 'xl'>('lg');
  const [captionStyle, setCaptionStyle] = useState<'box' | 'outline' | 'minimal'>('box');
  const [position, setPosition] = useState<'bottom' | 'center' | 'top'>('bottom');

  // Find currently active cue
  const activeCue = cues.find(
    (cue) => currentTime >= cue.startTime && currentTime <= cue.endTime
  );

  const handleVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
      const url = URL.createObjectURL(file);
      setVideoUrl(url);
      setBackgroundType('video');
    }
  };

  const getFontSizeClass = () => {
    switch (fontSize) {
      case 'sm':
        return 'text-base md:text-lg';
      case 'md':
        return 'text-lg md:text-xl';
      case 'lg':
        return 'text-xl md:text-2xl font-bold';
      case 'xl':
        return 'text-2xl md:text-3xl font-extrabold';
    }
  };

  const getPositionClass = () => {
    switch (position) {
      case 'top':
        return 'top-8';
      case 'center':
        return 'top-1/2 -translate-y-1/2';
      case 'bottom':
        return 'bottom-8';
    }
  };

  const getBackgroundStyle = () => {
    switch (backgroundType) {
      case 'gradient-dark':
        return 'bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950';
      case 'gradient-emerald':
        return 'bg-gradient-to-br from-slate-950 via-emerald-950/60 to-slate-900';
      case 'gradient-indigo':
        return 'bg-gradient-to-br from-slate-950 via-indigo-950/60 to-slate-900';
      default:
        return 'bg-black';
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl flex flex-col font-khmer">
      {/* Header Toolbar */}
      <div className="p-3 bg-slate-950/80 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center space-x-2">
          <Film className="w-4 h-4 text-emerald-400" />
          <span className="font-bold text-slate-100">ទិដ្ឋភាពវីដេអូ & ចំណងជើងរង (Caption Preview)</span>
        </div>

        {/* Style Controls */}
        <div className="flex items-center space-x-2">
          {/* Background Selector */}
          <select
            value={backgroundType}
            onChange={(e) => setBackgroundType(e.target.value as any)}
            className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-200 text-xs focus:outline-none"
          >
            <option value="gradient-dark">ផ្ទៃក្រោយ: Dark Slate</option>
            <option value="gradient-emerald">ផ្ទៃក្រោយ: Emerald Studio</option>
            <option value="gradient-indigo">ផ្ទៃក្រោយ: Deep Indigo</option>
            {videoUrl && <option value="video">វីដេអូផ្ទាល់ខ្លួន (Custom Video)</option>}
          </select>

          {/* Upload Video Background */}
          <label className="flex items-center space-x-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-750 text-slate-300 border border-slate-700 cursor-pointer transition">
            <Upload className="w-3.5 h-3.5" />
            <span>ផ្ទុកវីដេអូ</span>
            <input
              type="file"
              accept="video/*"
              onChange={handleVideoUpload}
              className="hidden"
            />
          </label>

          {/* Subtitle Font Size */}
          <select
            value={fontSize}
            onChange={(e) => setFontSize(e.target.value as any)}
            className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-200 text-xs focus:outline-none"
          >
            <option value="sm">ទំហំ: តូច (S)</option>
            <option value="md">ទំហំ: មធ្យម (M)</option>
            <option value="lg">ទំហំ: ធំ (L)</option>
            <option value="xl">ទំហំ: ធំខ្លាំង (XL)</option>
          </select>

          {/* Caption Style */}
          <select
            value={captionStyle}
            onChange={(e) => setCaptionStyle(e.target.value as any)}
            className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-200 text-xs focus:outline-none"
          >
            <option value="box">ម៉ូដ: ប្រអប់ខ្មៅ (Boxed)</option>
            <option value="outline">ម៉ូដ: បន្ទាត់រំលេច (Outline)</option>
            <option value="minimal">ម៉ូដ: អក្សរភ្លឺ (Glow)</option>
          </select>
        </div>
      </div>

      {/* 16:9 Video / Canvas Display */}
      <div className={`relative aspect-video w-full overflow-hidden ${getBackgroundStyle()} flex items-center justify-center`}>
        {backgroundType === 'video' && videoUrl ? (
          <video
            src={videoUrl}
            autoPlay
            loop
            muted
            playsInline
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-20">
            {/* Animated Ambient Studio Ring */}
            <div className="w-64 h-64 rounded-full border border-emerald-500/40 animate-ping"></div>
            <div className="w-96 h-96 rounded-full border border-cyan-500/20 animate-pulse"></div>
          </div>
        )}

        {/* Real-time Burnt-in Subtitle Overlay */}
        <div className={`absolute left-6 right-6 flex justify-center pointer-events-none ${getPositionClass()}`}>
          {activeCue ? (
            <div
              className={`transition-all duration-150 text-center max-w-3xl ${getFontSizeClass()} ${
                captionStyle === 'box'
                  ? 'bg-black/85 text-emerald-300 px-6 py-2.5 rounded-xl border border-white/10 shadow-2xl backdrop-blur-md'
                  : captionStyle === 'outline'
                  ? 'text-white font-black drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] stroke-black'
                  : 'text-emerald-400 drop-shadow-[0_0_12px_rgba(16,185,129,0.8)] font-bold'
              }`}
            >
              {activeCue.text}
            </div>
          ) : (
            <div className="text-slate-600 text-xs italic bg-slate-950/60 px-3 py-1 rounded-full border border-slate-800/60">
              {cues.length > 0 ? 'រង់ចាំឃ្លាបន្ទាប់...' : 'គ្មានចំណងជើងរងសកម្ម'}
            </div>
          )}
        </div>

        {/* Video Time Indicator Badge */}
        <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/60 backdrop-blur-sm text-[10px] font-mono text-slate-400 border border-white/10">
          {currentTime.toFixed(1)}s / {duration.toFixed(1)}s
        </div>
      </div>
    </div>
  );
}
