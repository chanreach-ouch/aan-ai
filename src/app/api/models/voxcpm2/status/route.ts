import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const EXPECTED_SAFETENSORS_BYTES = 4580080592;
const EXPECTED_VAE_BYTES = 376951122;

export async function GET() {
  try {
    const modelDir = path.join(process.cwd(), 'scripts', 'official_voxcpm2');
    const modelPath = path.join(modelDir, 'model.safetensors');
    const vaePath = path.join(modelDir, 'audiovae.pth');
    const partPath = path.join(modelDir, 'model.safetensors.part');

    const hasVae = fs.existsSync(vaePath) && fs.statSync(vaePath).size >= EXPECTED_VAE_BYTES * 0.95;
    const hasWeights = fs.existsSync(modelPath) && fs.statSync(modelPath).size >= EXPECTED_SAFETENSORS_BYTES * 0.95;

    if (hasWeights && hasVae) {
      const stats = fs.statSync(modelPath);
      const vaeStats = fs.statSync(vaePath);
      return NextResponse.json({
        downloaded: true,
        downloading: false,
        sizeMB: Math.round((stats.size + vaeStats.size) / (1024 * 1024)),
        totalBytes: stats.size + vaeStats.size,
        hasWeights: true,
        hasVae: true,
        message: 'Official OpenBMB VoxCPM2 Foundation Model (4.95 GB) is ready on disk',
      });
    }

    // Check if download is in progress
    if (fs.existsSync(partPath)) {
      const partStats = fs.statSync(partPath);
      const downloadedBytes = partStats.size;
      const pct = Math.min(99, Math.round((downloadedBytes / EXPECTED_SAFETENSORS_BYTES) * 100));

      return NextResponse.json({
        downloaded: false,
        downloading: true,
        downloadedBytes,
        totalBytes: EXPECTED_SAFETENSORS_BYTES,
        downloadProgressMB: Math.round(downloadedBytes / (1024 * 1024)),
        totalMB: Math.round(EXPECTED_SAFETENSORS_BYTES / (1024 * 1024)),
        percent: pct,
        hasVae,
        hasWeights: false,
        message: `Downloading official OpenBMB VoxCPM2 model: ${pct}%`,
      });
    }

    return NextResponse.json({
      downloaded: false,
      downloading: false,
      downloadedBytes: 0,
      totalBytes: EXPECTED_SAFETENSORS_BYTES,
      sizeMB: 4950,
      hasVae,
      hasWeights: false,
      message: 'Official OpenBMB VoxCPM2 model is not downloaded yet',
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const modelDir = path.join(process.cwd(), 'scripts', 'official_voxcpm2');
    const modelPath = path.join(modelDir, 'model.safetensors');
    const partPath = path.join(modelDir, 'model.safetensors.part');

    if (fs.existsSync(modelPath)) {
      fs.unlinkSync(modelPath);
    }
    if (fs.existsSync(partPath)) {
      fs.unlinkSync(partPath);
    }

    return NextResponse.json({ success: true, message: 'Deleted VoxCPM2 model weights' });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
