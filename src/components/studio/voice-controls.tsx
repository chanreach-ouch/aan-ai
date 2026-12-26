'use client';

import React, { useEffect, useState } from 'react';
import {
  Mic,
  Cpu,
  Zap,
  Volume2,
  Sliders,
  RotateCcw,
  Sparkles,
  UserCheck,
  PlusCircle,
  HardDrive,
  ShieldCheck,
} from 'lucide-react';
import { ClonedVoiceProfile, getSavedClonedVoices } from '@/lib/audio/voice-calibration';

export interface StudioSettings {
  voiceId: string;
  speed: number;
  pitch: number;
  volume: number;
}

interface VoiceControlsProps {
  settings: StudioSettings;
  onChangeSettings: (newSettings: StudioSettings) => void;
  onOpenVoiceCloneModal: () => void;
  onGenerateSpeech: () => void;
  isGenerating: boolean;
  progressPercent: number;
  progressStage: string;
  webGpuSupported: boolean;
}

export function VoiceControls({
  settings,
  onChangeSettings,
  onOpenVoiceCloneModal,
  onGenerateSpeech,
  isGenerating,
  progressPercent,
  progressStage,
  webGpuSupported,
}: VoiceControlsProps) {
  const [clonedVoices, setClonedVoices] = useState<ClonedVoiceProfile[]>([]);

  useEffect(() => {
    loadVoices();
  }, []);

  const loadVoices = async () => {
    const list = await getSavedClonedVoices();
    setClonedVoices(list);
  };

  const handleVoiceChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    if (e.target.value === '__NEW_CLONE__') {
      onOpenVoiceCloneModal();
      return;
    }
    onChangeSettings({
      ...settings,
      voiceId: e.target.value,
    });
  };

  const resetAudioParams = () => {
    onChangeSettings({
      ...settings,
      speed: 1.0,
      pitch: 1.0,
      volume: 1.0,
    });
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-2xl space-y-6">
      {/* Studio Header & Hardware Status */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-base font-bold text-slate-100 flex items-center space-x-2">
            <Sliders className="w-4 h-4 text-emerald-400" />
            <span>ស្ទូឌីយោសំឡេង (Voice Studio)</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            ដំណើរការដោយផ្ទាល់នៅលើម៉ាស៊ីនអ្នក ($0 Server Cost)
          </p>
        </div>

        {/* WebGPU Status Pill */}
        <div
          className={`flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
            webGpuSupported
              ? 'bg-emerald-950/80 text-emerald-400 border-emerald-500/40'
              : 'bg-amber-950/80 text-amber-300 border-amber-500/40'
          }`}
        >
          <Zap className="w-3.5 h-3.5" />
          <span>{webGpuSupported ? 'WebGPU Active' : 'WASM Accelerated'}</span>
        </div>
      </div>

      {/* Voice Selector */}
      <div className="space-y-2">
        <label className="text-xs font-medium text-slate-300 flex items-center justify-between">
          <span className="flex items-center space-x-1.5">
            <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>ជ្រើសរើសសំឡេង (Voice Actor)</span>
          </span>
          <button
            onClick={onOpenVoiceCloneModal}
            className="text-xs text-emerald-400 hover:text-emerald-300 flex items-center space-x-1 font-semibold"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>ក្លូនសំឡេងថ្មី (10s)</span>
          </button>
        </label>

        <select
          value={settings.voiceId}
          onChange={handleVoiceChange}
          className="w-full bg-slate-950 border border-slate-700/80 rounded-lg px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500 font-khmer transition"
        >
          <optgroup label="សំឡេងស្តង់ដារ (Native Studio Voices)">
            <option value="native_male">សុវណ្ណ (Sovan) • សំឡេងបុរសខ្មែរ ធម្មជាតិ</option>
            <option value="native_female">បុប្ផា (Bopha) • សំឡេងស្ត្រីខ្មែរ ទន់ភ្លន់</option>
          </optgroup>

          {clonedVoices.length > 0 && (
            <optgroup label="សំឡេងក្លូនផ្ទាល់ខ្លួន (My Cloned Voices)">
              {clonedVoices.map((cv) => (
                <option key={cv.id} value={cv.id}>
                  🎙️ {cv.name} ({new Date(cv.createdAt).toLocaleDateString()})
                </option>
              ))}
            </optgroup>
          )}

          <optgroup label="ផ្សេងៗ">
            <option value="__NEW_CLONE__">+ ក្លូនសំឡេងរបស់អ្នកឥឡូវនេះ...</option>
          </optgroup>
        </select>
      </div>

      {/* Sliders: Speed, Pitch, Volume */}
      <div className="space-y-4 pt-1">
        {/* Speed */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs text-slate-300 font-medium">
            <span>ល្បឿនអាន (Speed)</span>
            <span className="font-mono text-emerald-400 font-bold">{settings.speed.toFixed(2)}x</span>
          </div>
          <input
            type="range"
            min="0.5"
            max="1.75"
            step="0.05"
            value={settings.speed}
            onChange={(e) =>
              onChangeSettings({ ...settings, speed: parseFloat(e.target.value) })
            }
            className="w-full accent-emerald-500 bg-slate-800 h-1.5 rounded-lg appearance-none cursor-pointer"
          />
          <div className="flex justify-between text-[10px] text-slate-500">
            <span>0.5x (យឺត)</span>
            <span>1.0x (ធម្មតា)</span>
            <span>1.75x (លឿន)</span>
          </div>
        </div>

        {/* Pitch */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs text-slate-300 font-medium">
            <span>កម្រិតសំឡេង (Pitch)</span>
            <span className="font-mono text-emerald-400 font-bold">
              {settings.pitch > 1 ? `+${((settings.pitch - 1) * 10).toFixed(1)}` : `${((settings.pitch - 1) * 10).toFixed(1)}`}
            </span>
          </div>
          <input
            type="range"
            min="0.75"
            max="1.25"
            step="0.02"
            value={settings.pitch}
            onChange={(e) =>
              onChangeSettings({ ...settings, pitch: parseFloat(e.target.value) })
            }
            className="w-full accent-emerald-500 bg-slate-800 h-1.5 rounded-lg appearance-none cursor-pointer"
          />
          <div className="flex justify-between text-[10px] text-slate-500">
            <span>ទាប / ធ្ងន់ (Deep)</span>
            <span>ធម្មតា (Natural)</span>
            <span>ខ្ពស់ / ស្រាល (High)</span>
          </div>
        </div>

        <button
          onClick={resetAudioParams}
          className="text-xs text-slate-400 hover:text-slate-200 flex items-center space-x-1 pt-1"
        >
          <RotateCcw className="w-3 h-3" />
          <span>កំណត់លំនាំដើមឡើងវិញ</span>
        </button>
      </div>

      {/* Model Size Footprint & Storage Specs */}
      <div className="bg-slate-950/70 border border-slate-800/80 rounded-lg p-3 text-xs space-y-2">
        <div className="flex items-center justify-between text-slate-400">
          <span className="flex items-center space-x-1.5">
            <HardDrive className="w-3.5 h-3.5 text-cyan-400" />
            <span>អង្គចងចាំម៉ូដែល (Cache Footprint)</span>
          </span>
          <span className="text-cyan-300 font-mono font-semibold">&lt; 600 MB (int8)</span>
        </div>
        <div className="flex items-center justify-between text-slate-400">
          <span className="flex items-center space-x-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>សុវត្ថិភាពទិន្នន័យ (Privacy)</span>
          </span>
          <span className="text-emerald-400 font-medium">100% លើកុំព្យូទ័រអ្នក</span>
        </div>
      </div>

      {/* Synthesis Progress Bar */}
      {isGenerating && (
        <div className="space-y-2 p-3 bg-emerald-950/20 border border-emerald-500/30 rounded-lg animate-pulse">
          <div className="flex justify-between text-xs text-emerald-400 font-medium">
            <span>ដំណាក់កាល: {progressStage || 'ដំណើរការ...'}</span>
            <span className="font-mono">{progressPercent}%</span>
          </div>
          <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
            <div
              className="bg-gradient-to-r from-emerald-500 to-cyan-400 h-2 rounded-full transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            ></div>
          </div>
        </div>
      )}

      {/* Primary Action Button */}
      <button
        onClick={onGenerateSpeech}
        disabled={isGenerating}
        className={`w-full py-3.5 px-4 rounded-xl font-khmer font-bold text-sm shadow-xl flex items-center justify-center space-x-2 transition ${
          isGenerating
            ? 'bg-slate-800 text-slate-400 cursor-not-allowed border border-slate-700'
            : 'bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-slate-950 hover:shadow-emerald-500/25 active:scale-[0.99]'
        }`}
      >
        <Sparkles className="w-4 h-4" />
        <span>{isGenerating ? 'កំពុងផលិតសំឡេង...' : 'បង្កើតសំឡេងខ្មែរ (Generate Audio)'}</span>
      </button>
    </div>
  );
}
