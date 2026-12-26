/**
 * Mel-Spectrogram Extraction Engine for VoxCPM2
 * Exact numerical match with PyTorch `torchaudio.transforms.MelSpectrogram`:
 * - n_fft: 1024
 * - hop_length: 256
 * - win_length: 1024 (Hann window, periodic)
 * - n_mels: 80 (or 100)
 * - f_min: 0 Hz, f_max: 8000 Hz
 * - Log scaling: torch.clamp(mel, min=1e-5).log()
 */

export interface MelConfig {
  sampleRate: number; // 16000 or 24000
  nFft?: number; // 1024
  hopLength?: number; // 256
  winLength?: number; // 1024
  nMels?: number; // 80
  fMin?: number; // 0
  fMax?: number; // 8000
  clampMin?: number; // 1e-5
}

export const DEFAULT_MEL_CONFIG: MelConfig = {
  sampleRate: 16000,
  nFft: 1024,
  hopLength: 256,
  winLength: 1024,
  nMels: 80,
  fMin: 0,
  fMax: 8000,
  clampMin: 1e-5,
};

function hzToMel(hz: number): number {
  return 2595.0 * Math.log10(1.0 + hz / 700.0);
}

function melToHz(mel: number): number {
  return 700.0 * (Math.pow(10.0, mel / 2595.0) - 1.0);
}

/**
 * Creates Mel filterbank matrix of shape [nMels, (nFft / 2) + 1]
 * Matching torchaudio.functional.melscale_fbanks (HTK mel-scale, norm=None)
 */
export function createMelFilterbank(
  sampleRate: number,
  nFft: number = 1024,
  nMels: number = 80,
  fMin: number = 0,
  fMax: number = 8000
): Float32Array[] {
  const numBins = Math.floor(nFft / 2) + 1;
  const melMin = hzToMel(fMin);
  const melMax = hzToMel(fMax);

  // Linearly spaced points in Mel scale
  const melPoints = new Float32Array(nMels + 2);
  for (let i = 0; i < nMels + 2; i++) {
    melPoints[i] = melMin + (i / (nMels + 1)) * (melMax - melMin);
  }

  // Convert mel points to FFT bin indices
  const binPoints = new Float32Array(nMels + 2);
  for (let i = 0; i < nMels + 2; i++) {
    const hz = melToHz(melPoints[i]);
    binPoints[i] = (hz * nFft) / sampleRate;
  }

  const fbanks: Float32Array[] = [];
  for (let m = 0; m < nMels; m++) {
    const filter = new Float32Array(numBins);
    const left = binPoints[m];
    const center = binPoints[m + 1];
    const right = binPoints[m + 2];

    for (let k = 0; k < numBins; k++) {
      if (k >= left && k <= center && center > left) {
        filter[k] = (k - left) / (center - left);
      } else if (k > center && k <= right && right > center) {
        filter[k] = (right - k) / (right - center);
      } else {
        filter[k] = 0;
      }
    }
    fbanks.push(filter);
  }

  return fbanks;
}

/**
 * In-place Radix-2 Cooley-Tukey FFT
 */
function fft(real: Float32Array, imag: Float32Array) {
  const n = real.length;
  // Bit-reversal permutation
  let j = 0;
  for (let i = 0; i < n - 1; i++) {
    if (i < j) {
      const tempR = real[i];
      const tempI = imag[i];
      real[i] = real[j];
      imag[i] = imag[j];
      real[j] = tempR;
      imag[j] = tempI;
    }
    let k = n >> 1;
    while (k <= j) {
      j -= k;
      k >>= 1;
    }
    j += k;
  }

  // Butterfly computations
  for (let len = 2; len <= n; len <<= 1) {
    const halfLen = len >> 1;
    const angle = (-2.0 * Math.PI) / len;
    const wStepR = Math.cos(angle);
    const wStepI = Math.sin(angle);

    for (let i = 0; i < n; i += len) {
      let wR = 1.0;
      let wI = 0.0;
      for (let k = 0; k < halfLen; k++) {
        const uR = real[i + k];
        const uI = imag[i + k];
        const vR = real[i + k + halfLen] * wR - imag[i + k + halfLen] * wI;
        const vI = real[i + k + halfLen] * wI + imag[i + k + halfLen] * wR;

        real[i + k] = uR + vR;
        imag[i + k] = uI + vI;
        real[i + k + halfLen] = uR - vR;
        imag[i + k + halfLen] = uI - vI;

        const nextWR = wR * wStepR - wI * wStepI;
        const nextWI = wR * wStepI + wI * wStepR;
        wR = nextWR;
        wI = nextWI;
      }
    }
  }
}

/**
 * Computes Log-Mel Spectrogram from raw PCM audio matching PyTorch torchaudio.transforms.MelSpectrogram
 * Returns 2D array [nMels, numFrames]
 */
export function extractMelSpectrogram(
  audio: Float32Array,
  userConfig: Partial<MelConfig> = {}
): { mel: Float32Array[]; nMels: number; numFrames: number } {
  const config = { ...DEFAULT_MEL_CONFIG, ...userConfig };
  const { sampleRate, nFft = 1024, hopLength = 256, winLength = 1024, nMels = 80, fMin = 0, fMax = 8000, clampMin = 1e-5 } = config;

  // 1. Periodic Hann Window
  const window = new Float32Array(winLength);
  for (let i = 0; i < winLength; i++) {
    window[i] = 0.5 * (1.0 - Math.cos((2.0 * Math.PI * i) / winLength));
  }

  // 2. Center padding with reflect mode
  const pad = Math.floor(nFft / 2);
  const paddedLen = audio.length + 2 * pad;
  const paddedAudio = new Float32Array(paddedLen);

  for (let i = 0; i < paddedLen; i++) {
    let srcIdx = i - pad;
    if (srcIdx < 0) {
      srcIdx = -srcIdx; // reflect
    } else if (srcIdx >= audio.length) {
      srcIdx = 2 * (audio.length - 1) - srcIdx; // reflect
    }
    srcIdx = Math.max(0, Math.min(audio.length - 1, srcIdx));
    paddedAudio[i] = audio[srcIdx];
  }

  // 3. Short-Time Fourier Transform (STFT)
  const numFrames = Math.floor((paddedLen - nFft) / hopLength) + 1;
  const numBins = Math.floor(nFft / 2) + 1;
  const powerSpectrogram: Float32Array[] = [];

  const real = new Float32Array(nFft);
  const imag = new Float32Array(nFft);

  for (let t = 0; t < numFrames; t++) {
    const offset = t * hopLength;
    real.fill(0);
    imag.fill(0);

    for (let i = 0; i < winLength; i++) {
      real[i] = paddedAudio[offset + i] * window[i];
    }

    fft(real, imag);

    // Power spectrum: |X|^2 (torchaudio default power=2.0)
    const framePower = new Float32Array(numBins);
    for (let k = 0; k < numBins; k++) {
      framePower[k] = real[k] * real[k] + imag[k] * imag[k];
    }
    powerSpectrogram.push(framePower);
  }

  // 4. Mel Filterbank Dot Product
  const filterbank = createMelFilterbank(sampleRate, nFft, nMels, fMin, fMax);
  const melSpectrogram: Float32Array[] = [];

  for (let m = 0; m < nMels; m++) {
    const melRow = new Float32Array(numFrames);
    const filter = filterbank[m];

    for (let t = 0; t < numFrames; t++) {
      const framePower = powerSpectrogram[t];
      let sum = 0.0;
      for (let k = 0; k < numBins; k++) {
        sum += filter[k] * framePower[k];
      }
      // 5. Log scaling: torch.clamp(mel, min=1e-5).log()
      melRow[t] = Math.log(Math.max(clampMin, sum));
    }
    melSpectrogram.push(melRow);
  }

  return { mel: melSpectrogram, nMels, numFrames };
}

