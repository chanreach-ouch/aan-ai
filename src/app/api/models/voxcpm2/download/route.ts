import { NextResponse } from 'next/server';
import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';

let activeDownloadProcess: any = null;

export async function POST() {
  try {
    const modelDir = path.join(process.cwd(), 'scripts', 'official_voxcpm2');
    const modelPath = path.join(modelDir, 'model.safetensors');

    if (fs.existsSync(modelPath) && fs.statSync(modelPath).size >= 4500000000) {
      return NextResponse.json({
        success: true,
        alreadyDownloaded: true,
        message: 'Official OpenBMB VoxCPM2 model is already downloaded and ready',
      });
    }

    if (activeDownloadProcess) {
      return NextResponse.json({
        success: true,
        started: true,
        message: 'Official OpenBMB VoxCPM2 model download is currently running in background',
      });
    }

    const pythonExe = path.join(process.cwd(), '.venv', 'Scripts', 'python.exe');
    const scriptPath = path.join(process.cwd(), 'scripts', 'download_voxcpm2_official.py');

    activeDownloadProcess = spawn(pythonExe, [scriptPath], {
      detached: false,
      stdio: 'pipe',
    });

    activeDownloadProcess.stdout.on('data', (data: any) => {
      // Stream logs
    });

    activeDownloadProcess.stderr.on('data', (data: any) => {
      console.error('[VoxCPM2 Downloader Error]', data.toString());
    });

    activeDownloadProcess.on('close', (code: number) => {
      activeDownloadProcess = null;
    });

    return NextResponse.json({
      success: true,
      started: true,
      message: 'Started downloading official OpenBMB VoxCPM2 model (4,950 MB)',
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
