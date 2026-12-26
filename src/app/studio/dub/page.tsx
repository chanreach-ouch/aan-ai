'use client';

import React from 'react';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { DubModule } from '@/components/studio/DubModule';

export default function DubPage() {
  return (
    <div className="flex h-screen bg-zinc-50/50 overflow-hidden font-sans">
      <AppSidebar currentTab="dub" />
      <main className="flex-1 overflow-y-auto p-6 md:p-8">
        <div className="max-w-7xl mx-auto space-y-6">
          <DubModule />
        </div>
      </main>
    </div>
  );
}

