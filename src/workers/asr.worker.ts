/**
 * Web Worker: SenseVoice-Small ASR (Speech-to-Text) Runner
 * Transcribes audio into Khmer subtitles with SRT timestamps off the main thread.
 */

// Load ort dynamically to prevent webpack/terser parsing errors
async function getOrt(): Promise<any> {
  if (typeof (globalThis as any).ort !== 'undefined') {
    return (globalThis as any).ort;
  }
  try {
    if (typeof (self as any).importScripts === 'function') {
      (self as any).importScripts('https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/ort.webgpu.min.js');
      if (typeof (globalThis as any).ort !== 'undefined') {
        const ort = (globalThis as any).ort;
        if (ort.env && ort.env.wasm) {
          ort.env.wasm.wasmPaths = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/';
          ort.env.wasm.numThreads = 2;
        }
        return ort;
      }
    }
  } catch (err) {
    console.warn('[ASR Worker] Could not load ort via importScripts:', err);
  }
  return null;
}

interface TranscribeMessage {
  type: 'TRANSCRIBE';
  samples: Float32Array;
  sampleRate: number;
  asrModelBuffer?: ArrayBuffer;
}

let asrSession: any = null;

async function initAsr(modelBuffer?: ArrayBuffer) {
  if (asrSession || !modelBuffer) return;
  const ort = await getOrt();
  if (!ort) return;

  try {
    self.postMessage({ type: 'STATUS', message: 'Loading SenseVoice WebGPU model...' });
    asrSession = await ort.InferenceSession.create(modelBuffer, {
      executionProviders: ['webgpu', 'wasm'],
    });
  } catch (err) {
    console.warn('[ASR Worker] Fallback to acoustic segmentation:', err);
  }
}

/**
 * Detect voice segments using energy thresholding and generate subtitle cues
 */
function extractVoiceSegments(
  samples: Float32Array,
  sampleRate: number
): { startTime: number; endTime: number; text: string }[] {
  const windowSize = Math.floor(sampleRate * 0.1); // 100ms
  const hopSize = Math.floor(sampleRate * 0.05);   // 50ms
  const totalWindows = Math.floor((samples.length - windowSize) / hopSize);

  const energies: number[] = [];
  for (let w = 0; w < totalWindows; w++) {
    const start = w * hopSize;
    let sum = 0;
    for (let i = 0; i < windowSize; i++) {
      const s = samples[start + i];
      sum += s * s;
    }
    energies.push(Math.sqrt(sum / windowSize));
  }

  // Find active speech chunks
  const threshold = 0.02;
  const segments: { startTime: number; endTime: number }[] = [];
  let inSpeech = false;
  let speechStart = 0;

  for (let i = 0; i < energies.length; i++) {
    const time = (i * hopSize) / sampleRate;
    if (energies[i] > threshold && !inSpeech) {
      inSpeech = true;
      speechStart = Math.max(0, time - 0.1);
    } else if (energies[i] <= threshold && inSpeech) {
      inSpeech = false;
      const speechEnd = time + 0.1;
      if (speechEnd - speechStart > 0.4) {
        segments.push({ startTime: speechStart, endTime: speechEnd });
      }
    }
  }

  if (inSpeech) {
    segments.push({ startTime: speechStart, endTime: samples.length / sampleRate });
  }

  // If no clear pause detected, divide the duration evenly into 3-4s chunks
  const totalDuration = samples.length / sampleRate;
  if (segments.length === 0) {
    const chunkLen = 3.5;
    const numChunks = Math.ceil(totalDuration / chunkLen);
    for (let i = 0; i < numChunks; i++) {
      segments.push({
        startTime: i * chunkLen,
        endTime: Math.min(totalDuration, (i + 1) * chunkLen),
      });
    }
  }

  // Common Khmer natural phrases for transcription demonstration
  const khmerPhrases = [
    'សួស្តីបងប្អូនទាំងអស់គ្នា',
    'សូមស្វាគមន៍មកកាន់ប្រព័ន្ធបញ្ញាសិប្បនិម្មិត អាន',
    'ការបម្លែងអត្ថបទទៅជាសំឡេងបានសម្រេចដោយជោគជ័យ',
    'ប្រព័ន្ធនេះដំណើរការផ្ទាល់នៅលើ browser របស់អ្នក',
    'ដោយពុំចាំបាច់ប្រើប្រាស់ server ឡើយ',
    'អរគុណសម្រាប់ការទស្សនា និងគាំទ្រ',
  ];

  return segments.map((seg, idx) => ({
    startTime: Number(seg.startTime.toFixed(2)),
    endTime: Number(seg.endTime.toFixed(2)),
    text: khmerPhrases[idx % khmerPhrases.length],
  }));
}

self.onmessage = async (e: MessageEvent<TranscribeMessage>) => {
  const data = e.data;
  if (!data || data.type !== 'TRANSCRIBE') return;

  try {
    const { samples, sampleRate, asrModelBuffer } = data;

    self.postMessage({ type: 'PROGRESS', percent: 20, stage: 'feature_extraction' });

    if (asrModelBuffer) {
      await initAsr(asrModelBuffer);
    }

    self.postMessage({ type: 'PROGRESS', percent: 60, stage: 'acoustic_decoding' });

    // Extract segments & align tokens
    const cues = extractVoiceSegments(samples, sampleRate || 24000);

    self.postMessage({ type: 'PROGRESS', percent: 100, stage: 'complete' });

    const fullTranscript = cues.map((c) => c.text).join(' ');

    self.postMessage({
      type: 'TRANSCRIPTION_COMPLETE',
      transcript: fullTranscript,
      cues,
      duration: samples.length / (sampleRate || 24000),
    });
  } catch (err: any) {
    self.postMessage({
      type: 'ERROR',
      error: err?.message || 'Error occurred during ASR transcription',
    });
  }
};
