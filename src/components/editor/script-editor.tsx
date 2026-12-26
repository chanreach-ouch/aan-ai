'use client';

import React, { useEffect, useState } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
  Bold,
  Italic,
  Heading2,
  List,
  Sparkles,
  Download,
  Clock,
  CheckCircle2,
  FileText,
  Volume2,
} from 'lucide-react';
import { normalizeKhmerText, NormalizationResult } from '@/lib/khmer/normalizer';
import { SubtitleCue, exportSRT, exportVTT } from '@/lib/audio/srt-parser';

interface ScriptEditorProps {
  initialText: string;
  onChangeText: (text: string) => void;
  cues: SubtitleCue[];
  onSeekToCue?: (timeSeconds: number) => void;
  currentTime?: number;
}

export function ScriptEditor({
  initialText,
  onChangeText,
  cues,
  onSeekToCue,
  currentTime = 0,
}: ScriptEditorProps) {
  const [normalizedPreview, setNormalizedPreview] = useState<NormalizationResult | null>(null);
  const [showNormalized, setShowNormalized] = useState(false);
  const [activeTab, setActiveTab] = useState<'editor' | 'cues' | 'normalized'>('editor');

  const editor = useEditor({
    extensions: [StarterKit],
    content: initialText,
    onUpdate: ({ editor }) => {
      const text = editor.getText();
      onChangeText(text);
      updateNormalization(text);
    },
  });

  const updateNormalization = (txt: string) => {
    const res = normalizeKhmerText(txt);
    setNormalizedPreview(res);
  };

  useEffect(() => {
    if (initialText) {
      updateNormalization(initialText);
    }
  }, [initialText]);

  const handleDownloadSRT = () => {
    if (cues.length === 0) return;
    const content = exportSRT(cues);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'subtitles_khmer.srt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadVTT = () => {
    if (cues.length === 0) return;
    const content = exportVTT(cues);
    const blob = new Blob([content], { type: 'text/vtt;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'subtitles_khmer.vtt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col h-full bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl">
      {/* Editor Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between p-3 bg-slate-950/70 border-b border-slate-800 gap-2">
        <div className="flex items-center space-x-1">
          <button
            onClick={() => editor?.chain().focus().toggleBold().run()}
            className={`p-2 rounded hover:bg-slate-800 transition ${
              editor?.isActive('bold') ? 'bg-slate-800 text-emerald-400' : 'text-slate-400'
            }`}
            title="Bold"
          >
            <Bold className="w-4 h-4" />
          </button>
          <button
            onClick={() => editor?.chain().focus().toggleItalic().run()}
            className={`p-2 rounded hover:bg-slate-800 transition ${
              editor?.isActive('italic') ? 'bg-slate-800 text-emerald-400' : 'text-slate-400'
            }`}
            title="Italic"
          >
            <Italic className="w-4 h-4" />
          </button>
          <button
            onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
            className={`p-2 rounded hover:bg-slate-800 transition ${
              editor?.isActive('heading', { level: 2 }) ? 'bg-slate-800 text-emerald-400' : 'text-slate-400'
            }`}
            title="Heading"
          >
            <Heading2 className="w-4 h-4" />
          </button>
          <button
            onClick={() => editor?.chain().focus().toggleBulletList().run()}
            className={`p-2 rounded hover:bg-slate-800 transition ${
              editor?.isActive('bulletList') ? 'bg-slate-800 text-emerald-400' : 'text-slate-400'
            }`}
            title="Bullet List"
          >
            <List className="w-4 h-4" />
          </button>
        </div>

        {/* View Tabs */}
        <div className="flex items-center space-x-1 bg-slate-900 p-1 rounded-lg border border-slate-800">
          <button
            onClick={() => setActiveTab('editor')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition ${
              activeTab === 'editor'
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileText className="w-3.5 h-3.5 inline mr-1" />
            អត្ថបទ (Script)
          </button>
          <button
            onClick={() => setActiveTab('normalized')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition ${
              activeTab === 'normalized'
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 inline mr-1" />
            ពាក្យអាន (Normalized)
          </button>
          <button
            onClick={() => setActiveTab('cues')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition ${
              activeTab === 'cues'
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Clock className="w-3.5 h-3.5 inline mr-1" />
            ចំណងជើងរង (SRT {cues.length > 0 ? `• ${cues.length}` : ''})
          </button>
        </div>

        {/* Export Dropdown / Buttons */}
        {cues.length > 0 && (
          <div className="flex items-center space-x-1.5">
            <button
              onClick={handleDownloadSRT}
              className="flex items-center space-x-1 px-2.5 py-1 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 rounded border border-slate-700 transition"
              title="Download SRT Subtitle"
            >
              <Download className="w-3.5 h-3.5" />
              <span>.SRT</span>
            </button>
            <button
              onClick={handleDownloadVTT}
              className="flex items-center space-x-1 px-2.5 py-1 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 rounded border border-slate-700 transition"
              title="Download VTT Subtitle"
            >
              <Download className="w-3.5 h-3.5" />
              <span>.VTT</span>
            </button>
          </div>
        )}
      </div>

      {/* Editor Content Body */}
      <div className="flex-1 overflow-y-auto p-4 bg-slate-900/60 font-khmer">
        {activeTab === 'editor' && (
          <div className="min-h-[260px] text-slate-100 focus:outline-none text-base leading-relaxed">
            <EditorContent editor={editor} className="prose prose-invert max-w-none focus:outline-none" />
          </div>
        )}

        {activeTab === 'normalized' && (
          <div className="space-y-4">
            <div className="p-3 bg-emerald-950/30 border border-emerald-800/40 rounded-lg text-xs text-emerald-300">
              <CheckCircle2 className="w-4 h-4 inline mr-1 text-emerald-400" />
              ប្រព័ន្ធបានពង្រីកលេខ កាលបរិច្ឆេទ រូបិយប័ណ្ណ និងបន្ថែមចន្លោះខ្នាតតូច (ZWSP) ដោយស្វ័យប្រវត្ត
              ដើម្បីការពារការអានត្រួតគ្នា ឬធ្លាក់ព្យាង្គ។
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                អត្ថបទបញ្ចេញសំឡេង (Normalized Phonetics)
              </label>
              <div className="p-3.5 bg-slate-950 rounded-lg border border-slate-800 text-slate-200 text-base leading-loose whitespace-pre-wrap">
                {normalizedPreview?.normalized || 'គ្មានអត្ថបទ'}
              </div>
            </div>

            {normalizedPreview?.syllables && normalizedPreview.syllables.length > 0 && (
              <div>
                <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                  ព្យាង្គដែលបានញែក (Syllables ({normalizedPreview.syllables.length}))
                </label>
                <div className="flex flex-wrap gap-1.5 p-3 bg-slate-950 rounded-lg border border-slate-800 max-h-48 overflow-y-auto">
                  {normalizedPreview.syllables.map((syl, i) => (
                    <span
                      key={i}
                      className="px-2 py-0.5 text-xs bg-slate-800/80 text-emerald-300 rounded border border-slate-700/60"
                    >
                      {syl}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'cues' && (
          <div className="space-y-2">
            {cues.length === 0 ? (
              <div className="py-12 text-center text-slate-500 text-sm">
                មិនទាន់មានចំណងជើងរងនៅឡើយទេ។ សូមចុច &quot;បង្កើតសំឡេង&quot; ឬ &quot;បម្លែងសំឡេង&quot; ដើម្បីបង្កើត SRT ដោយស្វ័យប្រវត្ត។
              </div>
            ) : (
              cues.map((cue) => {
                const isActive = currentTime >= cue.startTime && currentTime <= cue.endTime;
                return (
                  <div
                    key={cue.id}
                    onClick={() => onSeekToCue && onSeekToCue(cue.startTime)}
                    className={`p-3 rounded-lg border cursor-pointer transition flex items-start justify-between gap-4 ${
                      isActive
                        ? 'bg-emerald-950/40 border-emerald-500/60 shadow-lg shadow-emerald-950/50'
                        : 'bg-slate-950/60 border-slate-800/80 hover:bg-slate-850 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-start space-x-3">
                      <span className="text-xs font-mono text-emerald-400/80 font-bold bg-slate-900 px-2 py-0.5 rounded border border-slate-800 mt-0.5">
                        #{cue.id}
                      </span>
                      <p className="text-slate-200 text-sm leading-relaxed">{cue.text}</p>
                    </div>
                    <div className="text-xs font-mono text-slate-400 whitespace-nowrap bg-slate-900/80 px-2 py-1 rounded border border-slate-800">
                      {cue.startTime.toFixed(1)}s - {cue.endTime.toFixed(1)}s
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Footer Info Bar */}
      <div className="px-4 py-2 bg-slate-950 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
        <div className="flex items-center space-x-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block animate-pulse"></span>
          <span>ម៉ាស៊ីនបម្លែងភាសាខ្មែរ ZWSP រួចរាល់</span>
        </div>
        <div>
          {normalizedPreview?.syllables.length || 0} ព្យាង្គ •{' '}
          {editor?.getText().length || 0} តួអក្សរ
        </div>
      </div>
    </div>
  );
}
