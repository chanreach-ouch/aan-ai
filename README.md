# អាន / Aan.ai — Khmer AI Media Studio

A Khmer-focused AI audio and video studio built with **Next.js 14**, **TypeScript**, **Tailwind CSS**, **ONNX Runtime Web**, and **FFmpeg.wasm**, with local Python integration for **OpenBMB VoxCPM2** 48 kHz speech synthesis and zero-shot voice cloning.

## Features

- **Voice Studio (`VoiceModule`)**: Khmer Text-to-Speech (TTS), natural-language voice design, zero-shot voice cloning, rich script editor (TipTap), and waveform playback (WaveSurfer.js).
- **Transcribe (`TranscribeModule`)**: Khmer and bilingual (Khmer + English) speech-to-text transcription running in Web Workers (`Qwen3-ASR 0.6B Khmer`, `Whisper Small Khmer v2`).
- **Cut (`CutModule`)**: Browser-based audio/video trimming powered by `@ffmpeg/ffmpeg`.
- **Subtitles (`SubtitlesModule`)**: Automated SRT parsing, subtitle styling, and canvas preview/rendering.
- **Dub (`DubModule`)**: Audio/video dubbing workflow.
- **Settings (`SettingsModule`)**: Model registry, resumable downloads, and IndexedDB storage management.
- **Khmer NLP Pipeline (`src/lib/khmer/`)**: Text normalization, word segmentation, number-to-Khmer-words conversion, and English-to-Khmer transliteration.

## Tech Stack

- **Frontend**: Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS
- **Client-Side Inference & Media**: `onnxruntime-web` (WebGPU / WASM), `@ffmpeg/ffmpeg`, `wavesurfer.js`, `idb-keyval`
- **Local Python TTS Engine**: OpenBMB VoxCPM2 (`scripts/generate_voxcpm2_official.py`) via Next.js API routes

## Getting Started

### 1. Install frontend dependencies

```bash
npm install
```

### 2. (Optional) Set up Python environment for local VoxCPM2 TTS

```bash
python -m venv .venv
# Linux / macOS:
source .venv/bin/activate
# Windows:
# .venv\Scripts\activate

pip install -r requirements.txt
```

### 3. Download models

Large model weights (`.safetensors`, `.onnx`, `.pth`, `.bin`, `.wasm`) are excluded from git. You can download them from the in-app **Settings** panel or via the scripts in `scripts/`:

```bash
python scripts/download_voxcpm2_official.py
```

### 4. Run the development server

```bash
npm run dev
```

Open [http://localhost:3001](http://localhost:3001) in your browser.

## Project Structure

```text
├── public/              # Static assets, model configs, tokenizers
├── scripts/             # Model downloaders, ONNX export & validation scripts
└── src/
    ├── app/             # Next.js App Router pages & API routes (/api/tts, /api/models/*)
    ├── components/      # Studio modules, editor, player, subtitle & voice-clone UI
    ├── lib/             # Audio DSP, Khmer NLP, model registry, IndexedDB cache, FFmpeg
    └── workers/         # Web Workers for ASR and ONNX inference
```
