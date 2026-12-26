'use client';

import React, { useState, useRef } from 'react';
import {
  UploadCloud,
  Subtitles,
  Download,
  Play,
  Pause,
  Type,
  Palette,
  Sparkles,
  Layers,
  Film,
  Plus,
  Trash2,
} from 'lucide-react';
import { formatTime } from '@/lib/audio/srt-parser';
import {
  SubtitleItem,
  SubtitleStyle,
  DEFAULT_SUBTITLE_STYLE,
  burnSubtitlesToVideo,
} from '@/lib/video/subtitles-canvas';

export function SubtitlesModule() {
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  // Subtitle items
  const [subtitles, setSubtitles] = useState<SubtitleItem[]>([
    {
      id: 1,
      startTime: 0.0,
      endTime: 3.5,
      text: 'ប្រាសាទអង្គរវត្ត គឺជាបេតិកភណ្ឌពិភពលោកដ៏អស្ចារ្យរបស់កម្ពុជា។',
    },
    {
      id: 2,
      startTime: 3.5,
      endTime: 7.8,
      text: 'កសាងឡើងក្នុងរជ្ជកាលព្រះបាទសូរ្យវរ្ម័នទី២ នៅដើមសតវត្សរ៍ទី១២។',
    },
    {
      id: 3,
      startTime: 7.8,
      endTime: 12.0,
      text: 'ស្ថាបត្យកម្មដ៏ល្អវិសេសវិសាល និងបង្ហាញពីភាពរុងរឿងនៃចក្រភពខ្មែរ។',
    },
  ]);

  // Typography & Styling state
  const [style, setStyle] = useState<SubtitleStyle>(DEFAULT_SUBTITLE_STYLE);

  // Export & Burning state
  const [isBurning, setIsBurning] = useState(false);
  const [burnProgress, setBurnProgress] = useState(0);
  const [burnedVideoUrl, setBurnedVideoUrl] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (videoUrl) URL.revokeObjectURL(videoUrl);
    setVideoFile(file);
    const url = URL.createObjectURL(file);
    setVideoUrl(url);
    setCurrentTime(0);
  };

  const handleUpdateText = (id: number, text: string) => {
    setSubtitles(subtitles.map((s) => (s.id === id ? { ...s, text } : s)));
  };

  const handleAddSubtitle = () => {
    const newId = subtitles.length > 0 ? Math.max(...subtitles.map((s) => s.id)) + 1 : 1;
    const lastEnd = subtitles.length > 0 ? subtitles[subtitles.length - 1].endTime : 0;
    setSubtitles([
      ...subtitles,
      {
        id: newId,
        startTime: lastEnd,
        endTime: lastEnd + 3.0,
        text: 'សូមបញ្ចូលអត្ថបទចំណងជើងរងថ្មី...',
      },
    ]);
  };

  const handleDeleteSubtitle = (id: number) => {
    setSubtitles(subtitles.filter((s) => s.id !== id));
  };

  const handleExportSrt = () => {
    let srt = '';
    subtitles.forEach((s, idx) => {
      const start = formatTime(s.startTime).replace('.', ',');
      const end = formatTime(s.endTime).replace('.', ',');
      srt += `${idx + 1}\n00:${start},000 --> 00:${end},000\n${s.text}\n\n`;
    });
    const blob = new Blob([srt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `subtitles_${Date.now()}.srt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleBurnSubtitles = async () => {
    if (!videoRef.current) return;

    setIsBurning(true);
    setBurnProgress(0);

    try {
      const blob = await burnSubtitlesToVideo(
        videoRef.current,
        subtitles,
        style,
        (pct) => setBurnProgress(pct)
      );

      const url = URL.createObjectURL(blob);
      setBurnedVideoUrl(url);
      setIsBurning(false);

      const a = document.createElement('a');
      a.href = url;
      a.download = `burned_${videoFile?.name || 'video'}.mp4`;
      a.click();
    } catch (err: any) {
      console.error('Subtitle burning error:', err);
      setIsBurning(false);
      alert(`Subtitle burn error: ${err?.message}`);
    }
  };

  const activeSubtitle = subtitles.find(
    (s) => currentTime >= s.startTime && currentTime <= s.endTime
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-zinc-200/80 p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono text-zinc-400 font-semibold uppercase tracking-wider">
              Studio Module
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-50 text-purple-700 border border-purple-200">
              Canvas MP4 Subtitle Burner
            </span>
          </div>
          <h2 className="text-xl font-bold text-zinc-900 mt-1">Khmer Subtitle Generator & Hardcoder</h2>
          <p className="text-xs text-zinc-500 mt-1 font-khmer">
            បង្កើត និងដុតចំណងជើងរងអក្សរខ្មែរ (Kantumruy, Battambang, Moul) ចូលក្នុងវីដេអូដោយផ្ទាល់ (Canvas MP4 Export)។
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleExportSrt}
            className="px-3 py-2 rounded-xl border border-zinc-200 hover:bg-zinc-50 text-xs font-semibold text-zinc-800 flex items-center gap-1.5 transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export .SRT</span>
          </button>

          <button
            onClick={handleBurnSubtitles}
            disabled={!videoFile || isBurning}
            className="px-4 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-xs font-semibold text-white flex items-center gap-1.5 transition shadow-xs disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            <span>{isBurning ? `Burning (${burnProgress}%)...` : 'Burn & Export MP4'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Video Preview with Live Subtitle Overlay (7 Cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white rounded-2xl border border-zinc-200/80 p-5 shadow-xs space-y-4">
            {!videoUrl ? (
              <label className="border-2 border-dashed border-zinc-200 hover:border-zinc-400 rounded-xl p-16 flex flex-col items-center justify-center cursor-pointer transition bg-zinc-50/50 hover:bg-zinc-50">
                <Film className="w-12 h-12 text-zinc-400 mb-3" />
                <span className="text-sm font-semibold text-zinc-800">Upload Video for Subtitling</span>
                <span className="text-xs text-zinc-400 mt-1">MP4, WebM, MOV</span>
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
                    controls
                    onTimeUpdate={(e) => setCurrentTime((e.target as HTMLVideoElement).currentTime)}
                    onLoadedMetadata={(e) => setDuration((e.target as HTMLVideoElement).duration)}
                    className="w-full h-full object-contain"
                  />

                  {/* Live Subtitle Overlay Preview */}
                  {activeSubtitle && (
                    <div
                      className="absolute left-0 right-0 pointer-events-none flex justify-center px-4"
                      style={{ bottom: `${100 - style.yOffsetPercent}%` }}
                    >
                      <div
                        style={{
                          fontFamily: style.fontFamily,
                          fontSize: `${style.fontSize}px`,
                          color: style.textColor,
                          backgroundColor:
                            style.boxOpacity > 0
                              ? `rgba(0, 0, 0, ${style.boxOpacity})`
                              : 'transparent',
                          textShadow:
                            style.outlineWidth > 0
                              ? `-1px -1px 0 ${style.outlineColor}, 1px -1px 0 ${style.outlineColor}, -1px 1px 0 ${style.outlineColor}, 1px 1px 0 ${style.outlineColor}`
                              : 'none',
                        }}
                        className="px-4 py-2 rounded-lg font-semibold text-center leading-normal max-w-[90%]"
                      >
                        {activeSubtitle.text}
                      </div>
                    </div>
                  )}
                </div>

                {/* Typography Styling Card */}
                <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200/80 space-y-3">
                  <span className="text-xs font-semibold text-zinc-900 flex items-center gap-1.5">
                    <Type className="w-3.5 h-3.5 text-zinc-600" />
                    <span>Khmer Font & Style Customization</span>
                  </span>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <label className="text-[11px] text-zinc-500 block mb-1">Font Family</label>
                      <select
                        value={style.fontFamily}
                        onChange={(e) =>
                          setStyle({ ...style, fontFamily: e.target.value as any })
                        }
                        className="w-full bg-white border border-zinc-200 rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer"
                      >
                        <option value="Kantumruy Pro">Kantumruy Pro</option>
                        <option value="Battambang">Battambang</option>
                        <option value="Moul">Moul (មូល)</option>
                        <option value="Siemreap">Siemreap</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[11px] text-zinc-500 block mb-1">Font Size ({style.fontSize}px)</label>
                      <input
                        type="range"
                        min={18}
                        max={48}
                        value={style.fontSize}
                        onChange={(e) =>
                          setStyle({ ...style, fontSize: parseInt(e.target.value, 10) })
                        }
                        className="w-full accent-zinc-950 mt-1 cursor-pointer"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] text-zinc-500 block mb-1">Text Color</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={style.textColor}
                          onChange={(e) => setStyle({ ...style, textColor: e.target.value })}
                          className="w-7 h-7 rounded border border-zinc-200 cursor-pointer p-0"
                        />
                        <span className="font-mono text-[11px] text-zinc-600">{style.textColor}</span>
                      </div>
                    </div>

                    <div>
                      <label className="text-[11px] text-zinc-500 block mb-1">Box Opacity ({Math.round(style.boxOpacity * 100)}%)</label>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.1}
                        value={style.boxOpacity}
                        onChange={(e) =>
                          setStyle({ ...style, boxOpacity: parseFloat(e.target.value) })
                        }
                        className="w-full accent-zinc-950 mt-1 cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Subtitle Timeline Editor (5 Cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-2xl border border-zinc-200/80 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <span className="text-xs font-semibold text-zinc-900">Subtitle Cues</span>
              <button
                onClick={handleAddSubtitle}
                className="px-2.5 py-1 rounded-lg bg-zinc-900 text-white text-xs font-medium flex items-center gap-1 hover:bg-zinc-800 transition shadow-xs"
              >
                <Plus className="w-3 h-3" />
                <span>Add Cue</span>
              </button>
            </div>

            <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
              {subtitles.map((sub) => {
                const isActive = currentTime >= sub.startTime && currentTime <= sub.endTime;
                return (
                  <div
                    key={sub.id}
                    className={`p-3 rounded-xl border transition space-y-2 ${
                      isActive
                        ? 'border-zinc-950 bg-zinc-50'
                        : 'border-zinc-200/80 hover:border-zinc-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-semibold px-2 py-0.5 rounded bg-zinc-100 text-zinc-600">
                        {formatTime(sub.startTime)} → {formatTime(sub.endTime)}
                      </span>
                      <button
                        onClick={() => handleDeleteSubtitle(sub.id)}
                        className="p-1 text-zinc-400 hover:text-red-500 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <textarea
                      value={sub.text}
                      onChange={(e) => handleUpdateText(sub.id, e.target.value)}
                      rows={2}
                      className="w-full text-xs font-khmer bg-zinc-50/50 focus:bg-white border border-zinc-200 rounded-lg p-2 resize-none focus:outline-none focus:border-zinc-950 leading-relaxed"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

