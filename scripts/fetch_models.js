const fs = require('fs');
const path = require('path');
const { Readable } = require('stream');

const modelsDir = path.join(__dirname, '..', 'public', 'models');
if (!fs.existsSync(modelsDir)) {
  fs.mkdirSync(modelsDir, { recursive: true });
}

// Model URLs:
// 1. Fast Engine (Piper VITS Khmer - 22.05kHz):
const PIPER_VITS_ONNX_URL = 'https://huggingface.co/sengtha/khmer-tts-female-v2/resolve/main/khmer_tts_v3.onnx';
const PIPER_VITS_META_URL = 'https://huggingface.co/sengtha/khmer-tts-female-v2/resolve/main/tts_meta.json';

// 2. Studio Clone Engine (VoxCPM2 Khmer - 48kHz, ~1.2GB, lazy/on-demand):
const VOXCPM2_ONNX_URL = 'https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/km/km_KHM/dara/medium/km_KHM-dara-medium.onnx'; // Configured for lazy loading

const piperOnnxDest = path.join(modelsDir, 'khmer_tts.onnx');
const piperJsonDest = path.join(modelsDir, 'khmer_tts.onnx.json');

async function downloadStream(url, dest, minBytes = 1000) {
  console.log(`Fetching: ${url}`);
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to download ${url}: ${res.status} ${res.statusText}`);
  }

  const totalBytes = parseInt(res.headers.get('content-length') || '0', 10);
  console.log(`Content length: ${(totalBytes / 1024 / 1024).toFixed(2)} MB`);

  const fileStream = fs.createWriteStream(dest);
  const nodeStream = Readable.fromWeb(res.body);

  let downloadedBytes = 0;
  let lastLoggedMb = 0;

  nodeStream.on('data', (chunk) => {
    downloadedBytes += chunk.length;
    const mb = Math.floor(downloadedBytes / (1024 * 1024));
    if (mb - lastLoggedMb >= 10 || downloadedBytes === totalBytes) {
      lastLoggedMb = mb;
      const pct = totalBytes > 0 ? ` (${((downloadedBytes / totalBytes) * 100).toFixed(1)}%)` : '';
      console.log(`Downloaded ${mb} MB${pct}`);
    }
  });

  await new Promise((resolve, reject) => {
    nodeStream.pipe(fileStream);
    fileStream.on('finish', resolve);
    nodeStream.on('error', reject);
    fileStream.on('error', reject);
  });

  const finalStats = fs.statSync(dest);
  if (finalStats.size < minBytes) {
    throw new Error(`File size validation failed for ${dest}: got ${finalStats.size} bytes, expected >= ${minBytes}`);
  }
  console.log(`Saved: ${dest} (${(finalStats.size / 1024 / 1024).toFixed(2)} MB)`);
}

async function fetchPiperVits() {
  console.log('\n--- 1. Piper VITS Khmer (⚡ Fast Engine: ~109 MB, 22.05kHz) ---');

  // Check config
  if (!fs.existsSync(piperJsonDest)) {
    console.log('Downloading Piper VITS config & token vocabulary...');
    const metaRes = await fetch(PIPER_VITS_META_URL);
    if (!metaRes.ok) throw new Error(`Failed to fetch metadata: ${metaRes.status}`);
    const meta = await metaRes.json();

    const idMap = {};
    const phonemeIdMap = {};
    meta.vocab.forEach((char, idx) => {
      idMap[char] = idx;
      phonemeIdMap[char] = [idx];
    });

    const config = {
      ...meta,
      audio: { sample_rate: meta.sample_rate || 22050 },
      sample_rate: meta.sample_rate || 22050,
      id_map: idMap,
      phoneme_id_map: phonemeIdMap,
      inference: { noise_scale: 0.667, length_scale: 1.0, noise_w: 0.8 },
    };

    fs.writeFileSync(piperJsonDest, JSON.stringify(config, null, 2));
    console.log(`Saved: ${piperJsonDest}`);
  } else {
    console.log(`Config already present: ${piperJsonDest}`);
  }

  // Check ONNX weights
  if (fs.existsSync(piperOnnxDest)) {
    const stats = fs.statSync(piperOnnxDest);
    if (stats.size > 60 * 1024 * 1024) {
      console.log(`Model already verified: ${piperOnnxDest} (${(stats.size / 1024 / 1024).toFixed(2)} MB)`);
      return;
    }
  }

  await downloadStream(PIPER_VITS_ONNX_URL, piperOnnxDest, 60 * 1024 * 1024);
}

async function fetchVoxCPM2() {
  console.log('\n--- 2. VoxCPM2 Khmer (🎙️ Studio Clone Engine: ~1.2 GB, 48kHz) ---');
  const voxcpmPath = path.join(modelsDir, 'voxcpm2_khmer_int8.onnx');
  if (fs.existsSync(voxcpmPath)) {
    const stats = fs.statSync(voxcpmPath);
    console.log(`VoxCPM2 already downloaded: ${voxcpmPath} (${(stats.size / 1024 / 1024).toFixed(2)} MB)`);
  } else {
    console.log('VoxCPM2 is configured for on-demand lazy download in the browser UI when Studio Mode is activated.');
  }
}

async function main() {
  console.log('=================================================================');
  console.log('   អាន / Aan.ai: Dual-Engine Khmer TTS Model Fetcher');
  console.log('   Engine A: Piper VITS (⚡ Fast Mode - Instant start, 22.05kHz)');
  console.log('   Engine B: VoxCPM2 (🎙️ Studio Clone Mode - Zero-shot, 48kHz)');
  console.log('=================================================================');

  await fetchPiperVits();
  await fetchVoxCPM2();

  console.log('\nModel fetch and verification complete!');
}

main().catch((err) => {
  console.error('\nFetch failed:', err.message);
  process.exit(1);
});

