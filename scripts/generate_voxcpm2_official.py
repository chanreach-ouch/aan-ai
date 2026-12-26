#!/usr/bin/env python3
"""
Official OpenBMB VoxCPM2 Generation Engine
Directly calls OpenBMB VoxCPM2 PyTorch pipeline.
Outputs 48,000 Hz studio audio WAV file.
"""

import os
import sys
import json
import argparse
import numpy as np
import soundfile as sf

if sys.stdout.encoding.lower() != 'utf-8':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass

def generate(
    text: str,
    voice_design: str = "",
    cfg: float = 2.0,
    timesteps: int = 10,
    prompt_wav: str = "",
    prompt_text: str = "",
    out_path: str = "public/generated_speech.wav"
):
    # Format OpenBMB Voice Design prefix: "(${voice_design}) ${text}"
    full_prompt = text.strip()
    if voice_design and voice_design.strip():
        clean_desc = voice_design.strip().strip("()")
        full_prompt = f"({clean_desc}) {full_prompt}"

    print(f"[*] Input text: {full_prompt}", flush=True)

    # 1. Attempt loading official OpenBMB VoxCPM2 via voxcpm package
    try:
        from voxcpm import VoxCPM
        print("[*] Loading official OpenBMB VoxCPM2 model...", flush=True)
        model_dir = "scripts/official_voxcpm2"
        if os.path.exists(os.path.join(model_dir, "model.safetensors")):
            model = VoxCPM.from_pretrained(model_dir, load_denoiser=False)
        else:
            model = VoxCPM.from_pretrained("openbmb/VoxCPM2", load_denoiser=False)

        print(f"[*] Synthesizing speech (CFG={cfg}, Timesteps={timesteps})...", flush=True)
        
        gen_kwargs = {
            "text": full_prompt,
            "cfg_value": cfg,
            "inference_timesteps": timesteps,
        }
        if prompt_wav and os.path.exists(prompt_wav):
            gen_kwargs["prompt_wav_path"] = prompt_wav
            if prompt_text and prompt_text.strip():
                gen_kwargs["prompt_text"] = prompt_text.strip()

        wav = model.generate(**gen_kwargs)

        sample_rate = getattr(getattr(model, "tts_model", None), "sample_rate", 48000)
        os.makedirs(os.path.dirname(out_path) or ".", exist_ok=True)
        sf.write(out_path, wav, sample_rate)
        print(f"[SUCCESS] Generated 48 kHz studio audio to {out_path} ({len(wav)} samples)", flush=True)
        return out_path
    except Exception as e:
        print(f"[ERROR] Failed to load official openbmb/VoxCPM2: {e}", file=sys.stderr, flush=True)
        raise

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Official OpenBMB VoxCPM2 Synthesizer")
    parser.add_argument("--text", type=str, required=True, help="Input text to synthesize")
    parser.add_argument("--voice_design", type=str, default="", help="Natural language voice description")
    parser.add_argument("--cfg", type=float, default=2.0, help="Classifier-Free Guidance value")
    parser.add_argument("--timesteps", type=int, default=10, help="Diffusion inference timesteps")
    parser.add_argument("--prompt_wav", type=str, default="", help="Reference audio path for voice cloning")
    parser.add_argument("--prompt_text", type=str, default="", help="Transcript of reference audio")
    parser.add_argument("--output", type=str, default="public/generated_speech.wav", help="Output WAV path")
    args = parser.parse_args()

    generate(args.text, args.voice_design, args.cfg, args.timesteps, args.prompt_wav, args.prompt_text, args.output)
