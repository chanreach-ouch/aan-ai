'use client';

import React, { useState } from 'react';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { VoiceModule } from '@/components/studio/VoiceModule';
import { TranscribeModule } from '@/components/studio/TranscribeModule';
import { CutModule } from '@/components/studio/CutModule';
import { SubtitlesModule } from '@/components/studio/SubtitlesModule';
import { DubModule } from '@/components/studio/DubModule';
import { SettingsModule } from '@/components/studio/SettingsModule';

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<'voice' | 'transcribe' | 'cut' | 'subtitles' | 'dub' | 'settings'>('voice');

  return (
    <div className="flex h-screen bg-zinc-50/50 overflow-hidden font-sans">
      {/* Sleek KamVox-Style Collapsible Sidebar */}
      <AppSidebar currentTab={activeTab} onTabChange={(t) => setActiveTab(t as any)} />

      {/* Main Studio Workspace Area */}
      <main className="flex-1 overflow-y-auto p-6 md:p-8">
        <div className="max-w-7xl mx-auto space-y-6">
          {activeTab === 'voice' && <VoiceModule />}
          {activeTab === 'transcribe' && <TranscribeModule />}
          {activeTab === 'cut' && <CutModule />}
          {activeTab === 'subtitles' && <SubtitlesModule />}
          {activeTab === 'dub' && <DubModule />}
          {activeTab === 'settings' && <SettingsModule />}
        </div>
      </main>
    </div>
  );
}
