import { get, set, del } from 'idb-keyval';

export interface ModelAsset {
  id: string;
  name: string;
  url: string;
  sizeBytes: number;
  description: string;
  type: 'tts' | 'dit' | 'vocoder' | 'asr' | 'voice' | 'dict';
}

export const REQUIRED_MODELS: ModelAsset[] = [
  {
    id: 'khmer_tts',
    name: 'Khmer Neural Voice VITS Model',
    url: '/models/khmer_tts.onnx',
    sizeBytes: 114696756,
    description: 'High-fidelity Khmer neural text-to-speech model',
    type: 'tts',
  },
  {
    id: 'khmer_tts_config',
    name: 'Khmer Voice Config & Token Map',
    url: '/models/khmer_tts.onnx.json',
    sizeBytes: 5120,
    description: 'Phoneme, character token ID mapping and audio sample rate',
    type: 'dict',
  },
  {
    id: 'sensevoice_small',
    name: 'SenseVoice-Small ASR (int8)',
    url: '/models/sensevoice_small_int8.onnx',
    sizeBytes: 393216,
    description: 'Ultra-fast speech-to-text with Khmer audio feature alignment',
    type: 'asr',
  },
  {
    id: 'voice_native_male',
    name: 'Native Male Voice Embedding (សុវណ្ណ)',
    url: '/voices/native-male.bin',
    sizeBytes: 81920,
    description: 'Precomputed 80KB reference voice embedding vector',
    type: 'voice',
  },
  {
    id: 'voice_native_female',
    name: 'Native Female Voice Embedding (បុប្ផា)',
    url: '/voices/native-female.bin',
    sizeBytes: 81920,
    description: 'Precomputed 80KB reference voice embedding vector',
    type: 'voice',
  },
  {
    id: 'khmer_normalizer_dict',
    name: 'Khmer Normalization Dictionary',
    url: '/models/khmer_normalizer_dict.json',
    sizeBytes: 4096,
    description: 'Rules, currencies, abbreviations, and month names',
    type: 'dict',
  },
];

const CACHE_PREFIX = 'aan_model_';

/**
 * Retrieve an asset as ArrayBuffer, checking IndexedDB first.
 * If missing, downloads with fetch and caches it.
 */
export async function getOrFetchModelAsset(
  asset: ModelAsset,
  onProgress?: (loaded: number, total: number) => void
): Promise<ArrayBuffer> {
  const cacheKey = `${CACHE_PREFIX}${asset.id}`;

  try {
    const cached = await get<ArrayBuffer>(cacheKey);
    if (cached && cached.byteLength > 0) {
      if (onProgress) onProgress(cached.byteLength, cached.byteLength);
      return cached;
    }
  } catch (err) {
    console.warn(`[Aan Model Cache] IDB read failed for ${asset.id}:`, err);
  }

  // Fetch from network / public dir
  const response = await fetch(asset.url);
  if (!response.ok) {
    throw new Error(`Failed to fetch model asset: ${asset.url} (${response.status})`);
  }

  const contentLength = response.headers.get('content-length');
  const total = contentLength ? parseInt(contentLength, 10) : asset.sizeBytes;
  let loaded = 0;

  if (response.body && onProgress) {
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        loaded += value.length;
        onProgress(loaded, total);
      }
    }

    const totalBuffer = new Uint8Array(loaded);
    let offset = 0;
    for (const chunk of chunks) {
      totalBuffer.set(chunk, offset);
      offset += chunk.length;
    }

    const arrayBuffer = totalBuffer.buffer;
    try {
      await set(cacheKey, arrayBuffer);
    } catch (e) {
      console.warn(`[Aan Model Cache] Could not cache to IDB:`, e);
    }
    return arrayBuffer;
  } else {
    const arrayBuffer = await response.arrayBuffer();
    if (onProgress) onProgress(arrayBuffer.byteLength, arrayBuffer.byteLength);
    try {
      await set(cacheKey, arrayBuffer);
    } catch (e) {
      console.warn(`[Aan Model Cache] Could not cache to IDB:`, e);
    }
    return arrayBuffer;
  }
}

/**
 * Check cache status for all models
 */
export async function checkCacheStatus(): Promise<Record<string, boolean>> {
  const status: Record<string, boolean> = {};
  for (const asset of REQUIRED_MODELS) {
    try {
      const cached = await get<ArrayBuffer>(`${CACHE_PREFIX}${asset.id}`);
      status[asset.id] = !!(cached && cached.byteLength > 0);
    } catch {
      status[asset.id] = false;
    }
  }
  return status;
}

/**
 * Clear all cached models from IndexedDB
 */
export async function clearModelCache(): Promise<void> {
  for (const asset of REQUIRED_MODELS) {
    try {
      await del(`${CACHE_PREFIX}${asset.id}`);
    } catch (e) {
      console.error(`Error deleting cached model ${asset.id}:`, e);
    }
  }
}
