/**
 * In-browser FFmpeg WebAssembly Trimming & Audio Extraction Engine
 * Zero server compute, 100% private client-side processing
 */

import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';

let ffmpegInstance: FFmpeg | null = null;
let isLoaded = false;
let loadPromise: Promise<FFmpeg> | null = null;

export async function getFFmpeg(onLog?: (msg: string) => void): Promise<FFmpeg> {
  if (ffmpegInstance && isLoaded) {
    return ffmpegInstance;
  }

  if (loadPromise) {
    return loadPromise;
  }

  loadPromise = (async () => {
    const ffmpeg = new FFmpeg();
    if (onLog) {
      ffmpeg.on('log', ({ message }) => onLog(message));
    }

    // Load FFmpeg core wasm binaries from unpkg/jsdelivr
    const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd';
    await ffmpeg.load({
      coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
      wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
    });

    ffmpegInstance = ffmpeg;
    isLoaded = true;
    return ffmpeg;
  })();

  return loadPromise;
}

/**
 * Lossless stream-copy video trimming:
 * ffmpeg -ss [start] -to [end] -i input.mp4 -c copy output.mp4
 */
export async function trimVideo(
  videoFile: File | Blob,
  startSeconds: number,
  endSeconds: number,
  onProgress?: (progress: number) => void
): Promise<Blob> {
  const ffmpeg = await getFFmpeg();

  if (onProgress) {
    ffmpeg.on('progress', ({ progress }) => {
      onProgress(Math.min(100, Math.round(progress * 100)));
    });
  }

  const inputName = 'input.mp4';
  const outputName = 'trimmed_output.mp4';

  await ffmpeg.writeFile(inputName, await fetchFile(videoFile));

  // Run fast stream-copy trim
  await ffmpeg.exec([
    '-ss',
    startSeconds.toFixed(3),
    '-to',
    endSeconds.toFixed(3),
    '-i',
    inputName,
    '-c',
    'copy',
    outputName,
  ]);

  const outputData = await ffmpeg.readFile(outputName);
  const buffer = outputData instanceof Uint8Array ? outputData.buffer : (outputData as any);
  const blob = new Blob([buffer], { type: 'video/mp4' });

  // Cleanup virtual files
  try {
    await ffmpeg.deleteFile(inputName);
    await ffmpeg.deleteFile(outputName);
  } catch (e) {}

  return blob;
}

/**
 * Extract 16kHz Mono PCM Audio from Video for ASR Speech-to-Text
 */
export async function extractAudioTrack(videoFile: File | Blob): Promise<Blob> {
  const ffmpeg = await getFFmpeg();
  const inputName = 'video_input.mp4';
  const outputName = 'audio_track.wav';

  await ffmpeg.writeFile(inputName, await fetchFile(videoFile));

  // Convert to 16kHz mono WAV for high-accuracy Khmer speech recognition
  await ffmpeg.exec([
    '-i',
    inputName,
    '-vn',
    '-acodec',
    'pcm_s16le',
    '-ar',
    '16000',
    '-ac',
    '1',
    outputName,
  ]);

  const data = await ffmpeg.readFile(outputName);
  const buffer = data instanceof Uint8Array ? data.buffer : (data as any);
  const audioBlob = new Blob([buffer], { type: 'audio/wav' });

  try {
    await ffmpeg.deleteFile(inputName);
    await ffmpeg.deleteFile(outputName);
  } catch (e) {}

  return audioBlob;
}

/**
 * Merge Khmer voiceover into original video with -12dB audio ducking
 */
export async function mergeDubbedAudio(
  videoFile: File | Blob,
  dubbedAudio: Blob,
  duckingDb: number = -12,
  onProgress?: (progress: number) => void
): Promise<Blob> {
  const ffmpeg = await getFFmpeg();

  if (onProgress) {
    ffmpeg.on('progress', ({ progress }) => {
      onProgress(Math.min(100, Math.round(progress * 100)));
    });
  }

  const vIn = 'vid_orig.mp4';
  const aIn = 'dub_voice.wav';
  const out = 'dubbed_final.mp4';

  await ffmpeg.writeFile(vIn, await fetchFile(videoFile));
  await ffmpeg.writeFile(aIn, await fetchFile(dubbedAudio));

  // Complex filter to duck background audio by specified dB and overlay dubbed speech
  const duckVol = Math.pow(10, duckingDb / 20).toFixed(2);
  const filter = `[0:a]volume=${duckVol}[bg];[bg][1:a]amix=inputs=2:duration=longest[aout]`;

  await ffmpeg.exec([
    '-i',
    vIn,
    '-i',
    aIn,
    '-filter_complex',
    filter,
    '-map',
    '0:v',
    '-map',
    '[aout]',
    '-c:v',
    'copy',
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    out,
  ]);

  const outputData = await ffmpeg.readFile(out);
  const buffer = outputData instanceof Uint8Array ? outputData.buffer : (outputData as any);
  const resultBlob = new Blob([buffer], { type: 'video/mp4' });

  try {
    await ffmpeg.deleteFile(vIn);
    await ffmpeg.deleteFile(aIn);
    await ffmpeg.deleteFile(out);
  } catch (e) {}

  return resultBlob;
}

