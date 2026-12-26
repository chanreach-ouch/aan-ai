#!/usr/bin/env bash
set -e

MODELS_DIR="$(dirname "$0")/../public/models"
mkdir -p "$MODELS_DIR"

echo "================================================================="
echo "   អាន / Aan.ai: OpenBMB VoxCPM2 Model Fetcher"
echo "   Official OpenBMB 48kHz Khmer WebGPU Foundation Model (~1.94 GB)"
echo "================================================================="

BASE_URL="https://huggingface.co/Uddom/voxcpm2-khmer-webgpu/resolve/main"

FILES=(
  "manifest.json"
  "tokenizer.json"
  "embed_tokens.f16.bin"
  "vae/vae_decoder.onnx"
  "vae/vae_decoder.onnx.data"
  "q4f16/base_lm.onnx"
  "q4f16/base_lm.onnx.data"
  "q4f16/feat_encoder.onnx"
  "q4f16/feat_encoder.onnx.data"
  "q4f16/locdit_step.onnx"
  "q4f16/locdit_step.onnx.data"
  "q4f16/residual_lm_step.onnx"
  "q4f16/residual_lm_step.onnx.data"
)

mkdir -p "$MODELS_DIR/vae"
mkdir -p "$MODELS_DIR/q4f16"

for file in "${FILES[@]}"; do
  dest="$MODELS_DIR/$file"
  if [ ! -f "$dest" ]; then
    echo "Downloading $file..."
    curl -L -o "$dest" "$BASE_URL/$file"
  else
    echo "$file already exists."
  fi
done

echo "VoxCPM2 model synchronization complete!"

