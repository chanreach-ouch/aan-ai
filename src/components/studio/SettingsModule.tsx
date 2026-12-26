'use client';

import React, { useState, useEffect } from 'react';
import {
  HardDrive,
  Cpu,
  Trash2,
  Download,
  CheckCircle2,
  ShieldCheck,
  RefreshCw,
  ServerOff,
  Zap,
} from 'lucide-react';
import {
  MODEL_REGISTRY,
  ModelEntry,
  isModelCached,
  fetchAndCacheModel,
  deleteCachedModel,
  clearAllModelCache,
  getAllModelsCacheStatus,
  getStorageQuota,
} from '@/lib/models/registry';

export function SettingsModule() {
  const [cacheStatus, setCacheStatus] = useState<Record<string, boolean>>({});
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadProgress, setDownloadProgress] = useState<Record<string, number>>({});
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [storageInfo, setStorageInfo] = useState<{ usedBytes: number; quotaBytes: number; percentage: number }>({
    usedBytes: 0,
    quotaBytes: 10 * 1024 * 1024 * 1024,
    percentage: 0,
  });

  const [hardwareInfo, setHardwareInfo] = useState({
    webGpu: false,
    threads: 4,
    memoryGB: 8,
  });

  useEffect(() => {
    refreshStatus();

    // Check hardware
    if (typeof navigator !== 'undefined') {
      const threads = navigator.hardwareConcurrency || 4;
      const mem = (navigator as any).deviceMemory || 8;

      if ((navigator as any).gpu) {
        (navigator as any).gpu
          .requestAdapter()
          .then((adapter: any) => {
            setHardwareInfo({ webGpu: !!adapter, threads, memoryGB: mem });
          })
          .catch(() => {
            setHardwareInfo({ webGpu: false, threads, memoryGB: mem });
          });
      } else {
        setHardwareInfo({ webGpu: false, threads, memoryGB: mem });
      }
    }
  }, []);

  const refreshStatus = async () => {
    setIsRefreshing(true);
    try {
      const status = await getAllModelsCacheStatus();
      setCacheStatus(status);
      const quota = await getStorageQuota();
      setStorageInfo(quota);

      // Check if VoxCPM2 is downloading in backend
      try {
        const vRes = await fetch('/api/models/voxcpm2/status');
        if (vRes.ok) {
          const vData = await vRes.json();
          if (vData.downloading) {
            setDownloadingId('voxcpm2');
            setDownloadProgress((prev) => ({ ...prev, voxcpm2: vData.percent || 0 }));
          } else if (vData.downloaded) {
            setCacheStatus((prev) => ({ ...prev, voxcpm2: true }));
            if (downloadingId === 'voxcpm2') setDownloadingId(null);
          }
        }
      } catch (e) {}

      setStatusMessage('Cache status updated');
      setTimeout(() => setStatusMessage(null), 3000);
    } catch (e) {
      console.warn('Error refreshing cache status:', e);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleClearAllCache = async () => {
    if (confirm('Are you sure you want to clear and delete all model cache from Browser storage (IndexedDB)?')) {
      setIsRefreshing(true);
      try {
        const count = await clearAllModelCache();
        const status = await getAllModelsCacheStatus();
        setCacheStatus(status);
        const quota = await getStorageQuota();
        setStorageInfo(quota);
        alert(`Successfully cleared all model cache (${count} models purged) from browser storage!`);
      } catch (err: any) {
        alert(`Failed to clear cache: ${err?.message}`);
      } finally {
        setIsRefreshing(false);
      }
    }
  };

  const handleDownloadModel = async (model: ModelEntry) => {
    setDownloadingId(model.id);
    setDownloadProgress((prev) => ({ ...prev, [model.id]: 0 }));

    try {
      await fetchAndCacheModel(model.id, (loaded, total) => {
        const pct = total > 0 ? Math.round((loaded / total) * 100) : 50;
        setDownloadProgress((prev) => ({ ...prev, [model.id]: pct }));
      });
      await refreshStatus();
    } catch (err: any) {
      console.error(`Download failed for ${model.name}:`, err);
      alert(`Download failed for ${model.name}: ${err?.message}`);
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDeleteModel = async (id: string) => {
    if (confirm(`Are you sure you want to delete this model from browser cache to reclaim disk space?`)) {
      await deleteCachedModel(id);
      await refreshStatus();
    }
  };

  const modelsList = Array.isArray(MODEL_REGISTRY) ? MODEL_REGISTRY : Object.values(MODEL_REGISTRY);

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-zinc-200/80 p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono text-zinc-400 font-semibold uppercase tracking-wider">
              System Settings
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              Hardware Pre-Flight
            </span>
          </div>
          <h2 className="text-xl font-bold text-zinc-900 mt-1">Local Model Drawer & Hardware Diagnostics</h2>
          <p className="text-xs text-zinc-500 mt-1 font-khmer">
            គ្រប់គ្រងម៉ូដែល ONNX ក្នុង IndexedDB និងពិនិត្យសមត្ថភាពម៉ាស៊ីន (WebGPU, RAM, VRAM)។
          </p>
        </div>

        <div className="flex items-center gap-2 self-start md:self-auto flex-wrap">
          {statusMessage && (
            <span className="text-[11px] font-mono text-emerald-600 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
              {statusMessage}
            </span>
          )}

          <button
            onClick={refreshStatus}
            disabled={isRefreshing}
            className="px-3 py-2 rounded-xl border border-zinc-200 hover:bg-zinc-50 text-xs font-semibold text-zinc-800 flex items-center gap-1.5 transition disabled:opacity-50"
            title="Scan IndexedDB and update cache indicators"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-blue-600' : ''}`} />
            <span>{isRefreshing ? 'Checking...' : 'Refresh Status'}</span>
          </button>

          <button
            onClick={handleClearAllCache}
            disabled={isRefreshing}
            className="px-3 py-2 rounded-xl border border-red-200 bg-red-50/50 hover:bg-red-100/80 text-xs font-semibold text-red-700 flex items-center gap-1.5 transition disabled:opacity-50"
            title="Purge all downloaded model weights from IndexedDB"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear All Cache</span>
          </button>
        </div>
      </div>

      {/* Hardware Diagnostics & Storage Meter Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Card 1: WebGPU & Acceleration */}
        <div className="p-5 rounded-2xl bg-white border border-zinc-200/80 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-900 flex items-center gap-1.5">
              <Cpu className="w-4 h-4 text-zinc-600" />
              <span>Inference Hardware</span>
            </span>
            <span
              className={`px-2 py-0.5 rounded font-mono text-[10px] font-semibold flex items-center gap-1 ${
                hardwareInfo.webGpu
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  hardwareInfo.webGpu ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
              ></span>
              {hardwareInfo.webGpu ? 'WebGPU Active' : 'WASM SIMD'}
            </span>
          </div>

          <div className="space-y-1.5 text-xs text-zinc-600">
            <div className="flex justify-between">
              <span className="text-zinc-500">GPU Shader Model</span>
              <span className="font-mono text-zinc-900">
                {hardwareInfo.webGpu ? 'WebGPU 1.0 (Direct Compute)' : 'WASM Multi-threaded'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">CPU Concurrency</span>
              <span className="font-mono text-zinc-900">{hardwareInfo.threads} Cores</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Estimated Device RAM</span>
              <span className="font-mono text-zinc-900">~{hardwareInfo.memoryGB} GB</span>
            </div>
          </div>
        </div>

        {/* Card 2: IndexedDB Disk Meter */}
        <div className="p-5 rounded-2xl bg-white border border-zinc-200/80 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-900 flex items-center gap-1.5">
              <HardDrive className="w-4 h-4 text-zinc-600" />
              <span>IndexedDB Disk Meter</span>
            </span>
            <span className="font-mono text-xs font-bold text-zinc-900">
              {(storageInfo.usedBytes / 1024 / 1024).toFixed(1)} MB
            </span>
          </div>

          <div className="w-full bg-zinc-100 h-2 rounded-full overflow-hidden">
            <div
              className="h-full bg-zinc-950 transition-all duration-300"
              style={{ width: `${Math.max(2, storageInfo.percentage)}%` }}
            ></div>
          </div>

          <div className="flex justify-between text-[11px] text-zinc-500">
            <span>Storage Allocated</span>
            <span className="font-mono">
              {(storageInfo.quotaBytes / 1024 / 1024 / 1024).toFixed(1)} GB Available
            </span>
          </div>
        </div>

        {/* Card 3: Privacy & Zero Cloud Cost */}
        <div className="p-5 rounded-2xl bg-white border border-zinc-200/80 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-900 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Privacy & Cloud Fees</span>
            </span>
            <span className="px-2 py-0.5 rounded font-mono text-[10px] font-bold bg-emerald-100 text-emerald-800">
              $0.00 / Mo
            </span>
          </div>

          <div className="space-y-1.5 text-xs text-zinc-600">
            <div className="flex items-center gap-1.5 text-emerald-700 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Zero server API tokens or recurring bills</span>
            </div>
            <p className="text-[11px] text-zinc-500 leading-relaxed font-khmer">
              រាល់ការបំប្លែងទាំងអស់កើតឡើងនៅលើ Browser ផ្ទាល់ ធានាសុវត្ថិភាពទិន្នន័យឯកជន 100%។
            </p>
          </div>
        </div>
      </div>

      {/* Model Drawer Table */}
      <div className="bg-white rounded-2xl border border-zinc-200/80 p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
          <div>
            <span className="text-xs font-semibold text-zinc-900">Registered Local ONNX Models</span>
            <p className="text-[11px] text-zinc-400">Direct downloadable ONNX endpoints</p>
          </div>
          <span className="text-xs font-mono text-zinc-500">
            {Object.values(cacheStatus).filter(Boolean).length} / {modelsList.length} Cached
          </span>
        </div>

        <div className="space-y-3">
          {modelsList.map((model) => {
            const isCached = !!cacheStatus[model.id];
            const isDownloading = downloadingId === model.id;
            const progress = downloadProgress[model.id] || 0;

            return (
              <div
                key={model.id}
                className="p-4 rounded-xl border border-zinc-200/80 hover:border-zinc-300 transition flex flex-col md:flex-row md:items-center justify-between gap-3 bg-zinc-50/40"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-xs font-bold text-zinc-900">{model.name}</h4>
                    {model.isDefault && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                        Default Engine
                      </span>
                    )}
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-khmer bg-zinc-100 text-zinc-700">
                      {model.taskKhmer}
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-zinc-100 text-zinc-700">
                      {model.license}
                    </span>
                  </div>

                  <p className="text-xs text-zinc-500">{model.description || model.downloadUrl}</p>
                  {model.author && (
                    <p className="text-[10px] font-mono text-zinc-400">
                      Author: {model.author} {model.recommendedVRAM ? `• Recommended: ${model.recommendedVRAM}` : ''}
                    </p>
                  )}

                  {isDownloading && (
                    <div className="w-full max-w-xs bg-zinc-200 h-1 rounded-full overflow-hidden mt-1.5">
                      <div
                        className="bg-zinc-950 h-full transition-all duration-300"
                        style={{ width: `${progress}%` }}
                      ></div>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-3 shrink-0 self-end md:self-auto">
                  <div className="text-right">
                    <span className="font-mono text-xs font-bold text-zinc-900 block">
                      {model.sizeMB} MB
                    </span>
                    <span
                      className={`text-[10px] font-semibold block ${
                        isCached ? 'text-emerald-600' : isDownloading ? 'text-purple-600' : 'text-zinc-400'
                      }`}
                    >
                      {isCached
                        ? model.id === 'voxcpm2'
                          ? 'Official Model Ready'
                          : 'IndexedDB Cached'
                        : isDownloading
                        ? 'Downloading...'
                        : 'Not Downloaded'}
                    </span>
                  </div>

                  {isCached ? (
                    <button
                      onClick={() => handleDeleteModel(model.id)}
                      className="p-2 rounded-lg border border-zinc-200 hover:border-red-300 hover:bg-red-50 text-zinc-500 hover:text-red-600 transition"
                      title="Delete cached model to free disk storage"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      onClick={() => handleDownloadModel(model)}
                      disabled={isDownloading}
                      className="px-3 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-semibold flex items-center gap-1.5 transition disabled:opacity-50 shadow-xs"
                    >
                      {isDownloading ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>{progress}%</span>
                        </>
                      ) : (
                        <>
                          <Download className="w-3.5 h-3.5" />
                          <span>Download</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

