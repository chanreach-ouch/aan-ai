'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Mic,
  FileText,
  Scissors,
  Subtitles,
  Languages,
  Settings,
  ChevronLeft,
  ChevronRight,
  HardDrive,
  Cpu,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { getStorageQuota } from '@/lib/models/registry';

interface AppSidebarProps {
  currentTab?: string;
  onTabChange?: (tab: string) => void;
}

export function AppSidebar({ currentTab, onTabChange }: AppSidebarProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [webGpuActive, setWebGpuActive] = useState(false);
  const [storageUsedMB, setStorageUsedMB] = useState(0);

  useEffect(() => {
    if (typeof navigator !== 'undefined' && (navigator as any).gpu) {
      (navigator as any).gpu
        .requestAdapter()
        .then((adapter: any) => setWebGpuActive(!!adapter))
        .catch(() => setWebGpuActive(false));
    }

    getStorageQuota().then((q) => {
      setStorageUsedMB(Math.round(q.usedBytes / 1024 / 1024));
    });
  }, []);

  const navItems = [
    {
      group: 'Core Engine',
      items: [
        {
          id: 'voice',
          name: 'Voice Engine',
          kmName: 'សំឡេង (TTS & Clone)',
          href: '/voice',
          tabId: 'voice',
          icon: Mic,
          badge: 'VoxCPM2 48k',
          badgeColor: 'bg-purple-50 text-purple-700 border-purple-200',
        },
      ],
    },
    {
      group: 'Khmer AI Studio',
      items: [
        {
          id: 'transcribe',
          name: 'Transcribe',
          kmName: 'បំប្លែងសំឡេងជាអត្ថបទ',
          href: '/studio/transcribe',
          tabId: 'transcribe',
          icon: FileText,
          badge: 'ASR 0.6B',
          badgeColor: 'bg-blue-50 text-blue-700 border-blue-200',
        },
        {
          id: 'cut',
          name: 'Cut & Trim',
          kmName: 'កាត់តវីដេអូរហ័ស',
          href: '/studio/cut',
          tabId: 'cut',
          icon: Scissors,
          badge: 'Lossless',
          badgeColor: 'bg-zinc-100 text-zinc-700 border-zinc-200',
        },
        {
          id: 'subtitles',
          name: 'Subtitles',
          kmName: 'ចំណងជើងរងស្វ័យប្រវត្តិ',
          href: '/studio/subtitles',
          tabId: 'subtitles',
          icon: Subtitles,
          badge: 'Canvas Burn',
          badgeColor: 'bg-purple-50 text-purple-700 border-purple-200',
        },
        {
          id: 'dub',
          name: 'AI Dubbing',
          kmName: 'បញ្ចូលសំឡេងខ្មែរស្វ័យប្រវត្តិ',
          href: '/studio/dub',
          tabId: 'dub',
          icon: Languages,
          badge: 'NLLB-200',
          badgeColor: 'bg-amber-50 text-amber-700 border-amber-200',
        },
      ],
    },
    {
      group: 'System & Local Models',
      items: [
        {
          id: 'settings',
          name: 'Model Manager',
          kmName: 'គ្រប់គ្រងម៉ូដែល និង Settings',
          href: '/settings',
          tabId: 'settings',
          icon: Settings,
          badge: '7 Models',
          badgeColor: 'bg-zinc-100 text-zinc-700 border-zinc-200',
        },
      ],
    },
  ];

  const isItemActive = (item: { href: string; tabId: string }) => {
    if (currentTab) return currentTab === item.tabId;
    if (pathname === item.href) return true;
    if (item.href === '/voice' && (pathname === '/' || pathname === '/voice')) return true;
    return false;
  };

  const handleItemClick = (tabId: string, href: string) => {
    if (onTabChange) {
      onTabChange(tabId);
    }
  };

  return (
    <aside
      className={`h-screen bg-white border-r border-zinc-200/80 flex flex-col justify-between transition-all duration-300 z-30 shrink-0 select-none ${
        collapsed ? 'w-[74px]' : 'w-64'
      }`}
    >
      {/* Brand Header */}
      <div>
        <div className="h-16 px-4 flex items-center justify-between border-b border-zinc-100">
          <Link
            href="/"
            onClick={() => onTabChange && onTabChange('voice')}
            className="flex items-center gap-3 overflow-hidden cursor-pointer"
          >
            {/* Stylized Khmer Glyph 'អ' Icon */}
            <div className="w-9 h-9 rounded-xl bg-zinc-950 text-white flex items-center justify-center font-khmer text-lg font-bold shadow-sm shrink-0">
              អ
            </div>
            {!collapsed && (
              <div className="leading-tight">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-sm tracking-tight text-zinc-900">Aan.ai</span>
                  <span className="font-khmer text-xs font-semibold text-zinc-500">អាន</span>
                </div>
                <p className="text-[10px] font-mono font-medium text-emerald-600 tracking-wider uppercase">
                  Khmer AI Media Studio
                </p>
              </div>
            )}
          </Link>

          <button
            onClick={() => setCollapsed(!collapsed)}
            className="w-7 h-7 rounded-lg border border-zinc-200/80 hover:bg-zinc-100 text-zinc-500 flex items-center justify-center transition"
            title={collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* Navigation Groups */}
        <div className="p-3 space-y-5 overflow-y-auto">
          {navItems.map((group, gIdx) => (
            <div key={gIdx} className="space-y-1">
              {!collapsed && (
                <div className="px-2 py-1 text-[10px] font-mono font-semibold uppercase tracking-wider text-zinc-400">
                  {group.group}
                </div>
              )}

              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isItemActive(item);

                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={() => handleItemClick(item.tabId, item.href)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition cursor-pointer ${
                      active
                        ? 'bg-zinc-950 text-white shadow-xs'
                        : 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100/80'
                    }`}
                    title={collapsed ? `${item.name} (${item.kmName})` : undefined}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-zinc-500'}`} />
                    {!collapsed && (
                      <div className="flex-1 flex items-center justify-between overflow-hidden">
                        <div className="truncate">
                          <span className="font-semibold block truncate">{item.name}</span>
                          <span className={`text-[10.5px] font-khmer block truncate ${active ? 'text-zinc-300' : 'text-zinc-400'}`}>
                            {item.kmName}
                          </span>
                        </div>
                        {item.badge && (
                          <span
                            className={`text-[9.5px] font-mono px-1.5 py-0.5 rounded border ml-1 shrink-0 ${
                              active
                                ? 'bg-zinc-800 text-zinc-200 border-zinc-700'
                                : item.badgeColor
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </div>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Hardware & Privacy Status Box */}
      <div className="p-3 border-t border-zinc-100">
        {!collapsed ? (
          <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/80 text-[11px] space-y-2">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-zinc-600 font-medium">
                <Cpu className="w-3.5 h-3.5 text-zinc-500" />
                <span>Acceleration</span>
              </span>
              <span
                className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-semibold flex items-center gap-1 ${
                  webGpuActive
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    webGpuActive ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                ></span>
                {webGpuActive ? 'WebGPU' : 'WASM SIMD'}
              </span>
            </div>

            <div className="flex items-center justify-between text-zinc-500">
              <span className="flex items-center gap-1.5">
                <HardDrive className="w-3.5 h-3.5" />
                <span>Models Cached</span>
              </span>
              <span className="font-mono text-zinc-700 font-medium">{storageUsedMB} MB</span>
            </div>

            <div className="pt-1.5 border-t border-zinc-200/60 flex items-center justify-between text-[10px]">
              <span className="flex items-center gap-1 text-emerald-700 font-medium">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Zero Server Cost</span>
              </span>
              <span className="font-mono font-bold text-emerald-600">$0.00</span>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2 py-1">
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                webGpuActive ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
              title={webGpuActive ? 'WebGPU Active' : 'WASM SIMD Active'}
            ></span>
          </div>
        )}
      </div>
    </aside>
  );
}

