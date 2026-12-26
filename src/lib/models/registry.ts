import { get, set, del, keys } from 'idb-keyval';

export interface ModelMeta {
  id: string;
  name: string;
  task: 'tts' | 'asr' | 'translation';
  taskKhmer: string;
  sizeMB: number;
  license: string;
  downloadUrl: string;
  manifestUrl?: string;
  configUrl?: string;
  isDefault?: boolean;
  // Extended metadata for UI
  tagline?: string;
  description?: string;
  author?: string;
  quantization?: string;
  recommendedVRAM?: string;
  sampleRate?: number;
}

// Backward compatibility type alias
export type ModelEntry = ModelMeta;

/**
 * Standard VoxCPM2 OpenBMB TTS Model Entry
 */
export const TTS_MODEL: ModelMeta = {
  id: 'voxcpm2',
  name: 'VoxCPM2 (OpenBMB Official)',
  task: 'tts',
  taskKhmer: 'អក្សរទៅជាសំឡេង & ក្លូនសំឡេង',
  sizeMB: 4950,
  license: 'Apache-2.0',
  sampleRate: 48000,
  downloadUrl: 'https://huggingface.co/openbmb/VoxCPM2/resolve/main/model.safetensors',
  manifestUrl: 'https://huggingface.co/openbmb/VoxCPM2/resolve/main/config.json',
  isDefault: true,
  tagline: 'Official OpenBMB 2B Foundation Model with natural language Voice Design & zero-shot cloning',
  description: 'Official OpenBMB VoxCPM2 48 kHz foundation model (model.safetensors 4.58 GB + audiovae.pth 377 MB).',
  author: 'OpenBMB',
  quantization: 'bfloat16 / int8',
  recommendedVRAM: '6.0 GB VRAM / 8 GB RAM',
};

export const MODEL_REGISTRY: ModelMeta[] = [
  // 1. PRIMARY UNIFIED TTS: VoxCPM2
  TTS_MODEL,

  // 2. KHMER SPEECH-TO-TEXT (Seanghay Fine-Tune)
  {
    id: 'qwen3_asr_khmer',
    name: 'Qwen3-ASR 0.6B Khmer (Seanghay)',
    task: 'asr',
    taskKhmer: 'សំឡេងទៅជាអក្សរ (ខ្មែរ)',
    sizeMB: 1100,
    license: 'Apache-2.0',
    downloadUrl: 'https://huggingface.co/seanghay/Qwen3-ASR-0.6B-Khmer/resolve/main/model.safetensors',
    manifestUrl: 'https://huggingface.co/seanghay/Qwen3-ASR-0.6B-Khmer/resolve/main/config.json',
    isDefault: false,
    tagline: 'Native Khmer ASR trained on 700h DDD-Cambodia',
    description: 'Fine-tuned by Seanghay on ~700 hours of DDD-Cambodia dataset for state-of-the-art native Khmer speech recognition.',
    author: 'Seanghay / Qwen AI',
    quantization: 'int8',
    recommendedVRAM: '2.0 GB',
    sampleRate: 16000,
  },

  // 3. BILINGUAL SPEECH-TO-TEXT (Seanghay Whisper)
  {
    id: 'whisper_small_khmer',
    name: 'Whisper Small Khmer v2 (Seanghay)',
    task: 'asr',
    taskKhmer: 'សំឡេងទៅជាអក្សរ (ខ្មែរ + អង់គ្លេស)',
    sizeMB: 484,
    license: 'Apache-2.0',
    downloadUrl: 'https://huggingface.co/seanghay/whisper-small-khmer-v2/resolve/main/model.safetensors',
    manifestUrl: 'https://huggingface.co/seanghay/whisper-small-khmer-v2/resolve/main/config.json',
    isDefault: false,
    tagline: 'Lightweight bilingual Khmer + English speech-to-text',
    description: 'Fast, reliable transcription for conversational Khmer and English code-switched audio.',
    author: 'OpenAI / Khmer Community Fine-tune',
    quantization: 'int8',
    recommendedVRAM: '1.0 GB',
    sampleRate: 16000,
  },
];

// Mapping aliases for backward compatibility
const ALIAS_MAP: Record<string, string> = {
  'voxcpm2': 'voxcpm2',
  'voxcpm2_studio': 'voxcpm2',
  'voxcpm2-khmer': 'voxcpm2',
  'voxcpm2_khmer': 'voxcpm2',
  'khmer_tts_fast': 'voxcpm2',
  'piper-vits-khmer': 'voxcpm2',
  'khmer_tts': 'voxcpm2',
  'qwen3-asr-khmer': 'qwen3_asr_khmer',
  'whisper-small-khmer': 'whisper_small_khmer',
};

// Local files mapping (stored in /public/models/)
const LOCAL_PATH_MAP: Record<string, string> = {
  qwen3_asr_khmer: '/models/qwen3_asr_0.6b_khmer_int8.onnx',
  whisper_small_khmer: '/models/whisper_small_khmer_int8.onnx',
};

export function getModelById(id: string): ModelMeta | undefined {
  const normalizedId = ALIAS_MAP[id] || id;
  return MODEL_REGISTRY.find((m) => m.id === normalizedId);
}

const IDB_PREFIX = 'aan_model_';

/**
 * Check if a model exists in local cache or server model storage
 */
export async function isModelCached(id: string): Promise<boolean> {
  const normalizedId = ALIAS_MAP[id] || id;

  if (normalizedId === 'voxcpm2') {
    // Check server official OpenBMB model storage
    try {
      if (typeof window !== 'undefined') {
        const res = await fetch('/api/models/voxcpm2/status');
        if (res.ok) {
          const data = await res.json();
          if (data.downloaded) return true;
        }
      }
    } catch (e) {}
  }

  try {
    const data = await get(`${IDB_PREFIX}${normalizedId}`);
    if (!data) return false;
    const len = (data as any)?.byteLength || (data instanceof ArrayBuffer ? data.byteLength : 0);
    // Purge outdated small placeholders (< 4000 MB) for VoxCPM2 full model
    if (normalizedId === 'voxcpm2' && len > 0 && len < 4000 * 1024 * 1024) {
      await del(`${IDB_PREFIX}${normalizedId}`);
      return false;
    }
    return len >= (normalizedId === 'voxcpm2' ? 4000 * 1024 * 1024 : 1);
  } catch (e) {
    return false;
  }
}

/**
 * Fetch a model with genuine progress monitoring and cache.
 * For official OpenBMB VoxCPM2, triggers backend downloader and streams real progress.
 */
export async function fetchAndCacheModel(
  id: string,
  onProgress?: (loaded: number, total: number) => void
): Promise<ArrayBuffer | null> {
  const normalizedId = ALIAS_MAP[id] || id;
  const model = getModelById(normalizedId);

  if (!model) {
    throw new Error(`Model ${id} not found in registry`);
  }

  // Handle VoxCPM2 via official OpenBMB model service
  if (normalizedId === 'voxcpm2') {
    const totalBytes = 4580080592;
    // Trigger download
    const startRes = await fetch('/api/models/voxcpm2/download', { method: 'POST' });
    if (!startRes.ok) {
      const err = await startRes.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to start VoxCPM2 download');
    }

    // Poll status until complete with real progress
    while (true) {
      await new Promise((r) => setTimeout(r, 1000));
      const statusRes = await fetch('/api/models/voxcpm2/status');
      if (statusRes.ok) {
        const data = await statusRes.json();
        if (data.downloaded) {
          if (onProgress) onProgress(totalBytes, totalBytes);
          return new ArrayBuffer(0);
        }
        if (data.downloading) {
          if (onProgress) onProgress(data.downloadedBytes || 0, data.totalBytes || totalBytes);
        }
      }
    }
  }

  // 1. Check IndexedDB cache first
  try {
    const cached = await get<ArrayBuffer>(`${IDB_PREFIX}${normalizedId}`);
    if (cached && cached.byteLength > 0) {
      if (onProgress) onProgress(cached.byteLength, cached.byteLength);
      return cached;
    }
  } catch (e) {
    console.warn(`[Model Registry] Failed to read IDB cache for ${normalizedId}:`, e);
  }

  // 2. Real Model Download Execution from Hugging Face
  const totalBytes = (model.sizeMB || 500) * 1024 * 1024;
  let response: Response | null = null;
  const localUrl = LOCAL_PATH_MAP[normalizedId];

  if (localUrl) {
    try {
      const res = await fetch(localUrl);
      if (res.ok) response = res;
    } catch (e) {}
  }

  if (!response || !response.ok) {
    const res = await fetch(model.downloadUrl);
    if (!res.ok) {
      throw new Error(`Failed to download ${model.name} (${res.status} ${res.statusText})`);
    }
    response = res;
  }

  let buffer: ArrayBuffer;
  const contentLength = response.headers.get('content-length');
  const total = contentLength ? parseInt(contentLength, 10) : totalBytes;
  let loaded = 0;

  if (response.body && typeof ReadableStream !== 'undefined') {
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        loaded += value.length;
        if (onProgress) onProgress(loaded, total);
      }
    }

    const totalLength = chunks.reduce((acc, c) => acc + c.length, 0);
    const combined = new Uint8Array(totalLength);
    let offset = 0;
    for (const chunk of chunks) {
      combined.set(chunk, offset);
      offset += chunk.length;
    }
    buffer = combined.buffer;
  } else {
    buffer = await response.arrayBuffer();
    if (onProgress) onProgress(buffer.byteLength, totalBytes);
  }

  // Cache in IndexedDB
  try {
    await set(`${IDB_PREFIX}${normalizedId}`, buffer);
  } catch (idbErr) {
    console.warn(`[Model Registry] IndexedDB storage error for ${normalizedId}:`, idbErr);
  }

  return buffer;
}

/**
 * Remove a cached model from IndexedDB (including any aliases)
 */
export async function deleteCachedModel(id: string): Promise<void> {
  const normalizedId = ALIAS_MAP[id] || id;
  if (normalizedId === 'voxcpm2') {
    try {
      if (typeof window !== 'undefined') {
        await fetch('/api/models/voxcpm2/status', { method: 'DELETE' });
      }
    } catch (e) {}
  }
  await del(`${IDB_PREFIX}${normalizedId}`);
  // Also clean up any possible alias keys
  for (const [alias, target] of Object.entries(ALIAS_MAP)) {
    if (target === normalizedId) {
      await del(`${IDB_PREFIX}${alias}`).catch(() => {});
    }
  }
}

/**
 * Remove ALL cached neural models from IndexedDB
 */
export async function clearAllModelCache(): Promise<number> {
  let clearedCount = 0;
  try {
    const allKeys = await keys();
    for (const k of allKeys) {
      if (typeof k === 'string' && k.startsWith(IDB_PREFIX)) {
        await del(k);
        clearedCount++;
      }
    }
  } catch (e) {
    console.warn('[Model Registry] Error clearing model cache:', e);
  }
  return clearedCount;
}

/**
 * Get map of all models and their local cache status
 */
export async function getAllModelsCacheStatus(): Promise<Record<string, boolean>> {
  const status: Record<string, boolean> = {};
  for (const m of MODEL_REGISTRY) {
    status[m.id] = await isModelCached(m.id);
  }
  return status;
}

/**
 * Storage quota inspection
 */
export async function getStorageQuota(): Promise<{ usedBytes: number; quotaBytes: number; percentage: number }> {
  if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.estimate) {
    try {
      const est = await navigator.storage.estimate();
      const usedBytes = est.usage || 0;
      const quotaBytes = est.quota || 1024 * 1024 * 1024 * 10; // Default 10GB
      return {
        usedBytes,
        quotaBytes,
        percentage: Math.min(100, Math.round((usedBytes / quotaBytes) * 100)),
      };
    } catch (e) {
      console.warn('[Storage Quota Error]:', e);
    }
  }
  return { usedBytes: 0, quotaBytes: 1024 * 1024 * 1024 * 10, percentage: 0 };
}
