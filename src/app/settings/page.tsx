'use client';

import React from 'react';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { SettingsModule } from '@/components/studio/SettingsModule';

export default function SettingsPage() {
  return (
    <div className="flex h-screen bg-zinc-50/50 overflow-hidden font-sans">
      <AppSidebar currentTab="settings" />
      <main className="flex-1 overflow-y-auto p-6 md:p-8">
        <div className="max-w-7xl mx-auto space-y-6">
          <SettingsModule />
        </div>
      </main>
    </div>
  );
}

