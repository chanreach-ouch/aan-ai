const fs = require('fs');
const path = require('path');
const { Readable } = require('stream');

const modelsDir = path.join(__dirname, '..', 'public', 'models');
if (!fs.existsSync(modelsDir)) {
  fs.mkdirSync(modelsDir, { recursive: true });
}

const ONNX_URL = 'https://huggingface.co/sengtha/khmer-tts-female-v2/resolve/main/khmer_tts_v3.onnx';
const META_URL = 'https://huggingface.co/sengtha/khmer-tts-female-v2/resolve/main/tts_meta.json';

const onnxDest = path.join(modelsDir, 'khmer_tts.onnx');
const jsonDest = path.join(modelsDir, 'khmer_tts.onnx.json');

async function downloadStream(url, dest) {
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
  console.log(`Saved: ${dest} (${(finalStats.size / 1024 / 1024).toFixed(2)} MB)`);
}

async function main() {
  console.log('--- Downloading Real Khmer Voice Neural Checkpoint ---');

  // 1. Download Metadata & Config
  console.log('\n1. Fetching Model JSON & Vocabulary...');
  const metaRes = await fetch(META_URL);
  if (!metaRes.ok) throw new Error(`Failed to fetch metadata: ${metaRes.status}`);
  const meta = await metaRes.json();

  // Build unified phoneme/id_map for Piper & VITS compatibility
  const idMap = {};
  const phonemeIdMap = {};
  meta.vocab.forEach((char, idx) => {
    idMap[char] = idx;
    phonemeIdMap[char] = [idx];
  });

  const piperConfig = {
    ...meta,
    audio: {
      sample_rate: meta.sample_rate || 22050,
    },
    sample_rate: meta.sample_rate || 22050,
    id_map: idMap,
    phoneme_id_map: phonemeIdMap,
    espeak: {
      voice: 'km',
    },
    inference: {
      noise_scale: 0.667,
      length_scale: 1.0,
      noise_w: 0.8,
    },
  };

  fs.writeFileSync(jsonDest, JSON.stringify(piperConfig, null, 2));
  console.log(`Generated ${jsonDest} (${meta.vocab.length} vocabulary tokens, sample rate ${piperConfig.sample_rate}Hz)`);

  // 2. Download ONNX Neural Weights (> 60 MB)
  console.log('\n2. Downloading Khmer TTS ONNX Model weights...');
  if (fs.existsSync(onnxDest)) {
    const stats = fs.statSync(onnxDest);
    if (stats.size > 60 * 1024 * 1024) {
      console.log(`Model file already verified: ${onnxDest} (${(stats.size / 1024 / 1024).toFixed(2)} MB)`);
    } else {
      console.log(`Existing file is incomplete (${stats.size} bytes). Re-downloading...`);
      fs.unlinkSync(onnxDest);
      await downloadStream(ONNX_URL, onnxDest);
    }
  } else {
    await downloadStream(ONNX_URL, onnxDest);
  }

  // 3. Final Verification
  const onnxStats = fs.statSync(onnxDest);
  if (onnxStats.size < 60 * 1024 * 1024) {
    throw new Error(`Downloaded model size too small: ${(onnxStats.size / 1024 / 1024).toFixed(2)} MB. Must be > 60MB.`);
  }

  console.log('\n--- SUCCESS: Real Khmer ONNX Model successfully installed! ---');
  console.log(`Model path: ${onnxDest} (${(onnxStats.size / 1024 / 1024).toFixed(2)} MB)`);
  console.log(`Config path: ${jsonDest}`);
}

main().catch((err) => {
  console.error('\nError downloading real Khmer models:', err);
  process.exit(1);
});
