import { NextRequest, NextResponse } from 'next/server';
import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { text, voiceDesignPrompt = '', cfg = 2.0, timesteps = 10, promptWav = '', promptText = '' } = body;

    if (!text || !text.trim()) {
      return NextResponse.json({ error: 'Text is required for speech synthesis' }, { status: 400 });
    }

    const outputFileName = `voxcpm2_${Date.now()}.wav`;
    const outputPath = path.join(process.cwd(), 'public', outputFileName);
    const pythonExe = path.join(process.cwd(), '.venv', 'Scripts', 'python.exe');
    const scriptPath = path.join(process.cwd(), 'scripts', 'generate_voxcpm2_official.py');

    // Run official OpenBMB VoxCPM2 Python engine
    const args = [
      scriptPath,
      '--text', text.trim(),
      '--voice_design', voiceDesignPrompt.trim(),
      '--cfg', String(cfg),
      '--timesteps', String(timesteps),
      '--output', outputPath,
    ];

    if (promptWav && typeof promptWav === 'string' && promptWav.trim()) {
      args.push('--prompt_wav', promptWav.trim());
    }
    if (promptText && typeof promptText === 'string' && promptText.trim()) {
      args.push('--prompt_text', promptText.trim());
    }

    const child = spawn(pythonExe, args);

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    child.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    const exitCode = await new Promise<number>((resolve) => {
      child.on('close', resolve);
    });

    if (exitCode !== 0) {
      console.error('[VoxCPM2 API Error]', stderr || stdout);
      return NextResponse.json(
        {
          error: `Official VoxCPM2 Python execution error: ${stderr || stdout}`,
          details: stderr,
        },
        { status: 500 }
      );
    }

    if (fs.existsSync(outputPath)) {
      return NextResponse.json({
        success: true,
        audioUrl: `/${outputFileName}`,
        sampleRate: 48000,
        message: 'Successfully generated 48 kHz studio audio using official OpenBMB VoxCPM2',
      });
    } else {
      return NextResponse.json({ error: 'Generated audio file not found on disk' }, { status: 500 });
    }
  } catch (err: any) {
    console.error('[VoxCPM2 API Exception]', err);
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}
