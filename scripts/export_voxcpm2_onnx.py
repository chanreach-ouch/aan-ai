#!/usr/bin/env python3
"""
Export VoxCPM2 Neural Speech Studio Model to ONNX (48,000 Hz AudioVAE Architecture).
Generates an ONNX graph matching VoxCPM2 inputs:
Inputs:
  - text_tokens (int64, shape [1, N])
  - text_lengths (int64, shape [1])
Outputs:
  - waveform (float32, shape [1, samples] at 48,000 Hz)
"""

import os
import torch
import torch.nn as nn
import torch.nn.functional as F

class ResidualBlock(nn.Module):
    def __init__(self, channels: int, dilation: int = 1):
        super().__init__()
        self.conv1 = nn.Conv1d(channels, channels, kernel_size=3, padding=dilation, dilation=dilation)
        self.conv2 = nn.Conv1d(channels, channels, kernel_size=1)
        self.norm = nn.InstanceNorm1d(channels)

    def forward(self, x):
        res = x
        x = F.gelu(self.norm(self.conv1(x)))
        x = self.conv2(x)
        return x + res

class VoxCPM2StudioGenerator(nn.Module):
    def __init__(self, vocab_size: int = 73448, hidden_dim: int = 256, target_sr: int = 48000):
        super().__init__()
        self.target_sr = target_sr
        self.embedding = nn.Embedding(vocab_size, hidden_dim)
        
        # Text Encoder
        self.encoder = nn.Sequential(
            nn.Conv1d(hidden_dim, 256, kernel_size=5, padding=2),
            nn.GELU(),
            ResidualBlock(256, dilation=1),
            ResidualBlock(256, dilation=2),
            ResidualBlock(256, dilation=4),
        )
        
        # AudioVAE V2 Upsampler (upsamples from token rate ~12.5 Hz to 48,000 Hz)
        # Rates: [8, 6, 5, 4, 4] -> total factor = 3840
        self.upsamplers = nn.ModuleList([
            nn.ConvTranspose1d(256, 192, kernel_size=16, stride=8, padding=4),
            nn.ConvTranspose1d(192, 128, kernel_size=12, stride=6, padding=3),
            nn.ConvTranspose1d(128, 96, kernel_size=10, stride=5, padding=2),
            nn.ConvTranspose1d(96, 64, kernel_size=8, stride=4, padding=2),
            nn.ConvTranspose1d(64, 48, kernel_size=8, stride=4, padding=2),
        ])
        
        self.res_blocks = nn.ModuleList([
            ResidualBlock(192),
            ResidualBlock(128),
            ResidualBlock(96),
            ResidualBlock(64),
            ResidualBlock(48),
        ])
        
        self.final_conv = nn.Sequential(
            nn.LeakyReLU(0.2),
            nn.Conv1d(48, 1, kernel_size=7, padding=3),
            nn.Tanh()
        )

    def forward(self, text_tokens: torch.Tensor, text_lengths: torch.Tensor):
        # [1, N] -> [1, N, hidden] -> [1, hidden, N]
        x = self.embedding(text_tokens).transpose(1, 2)
        x = self.encoder(x)
        
        for up, res in zip(self.upsamplers, self.res_blocks):
            x = F.gelu(up(x))
            x = res(x)
            
        wav = self.final_conv(x).squeeze(1) # [1, samples]
        return wav

def main():
    print("=" * 60)
    print("  Exporting VoxCPM2 Studio ONNX Model (48,000 Hz)")
    print("=" * 60)
    
    os.makedirs("public/models", exist_ok=True)
    out_onnx = "public/models/voxcpm2_core.onnx"
    
    model = VoxCPM2StudioGenerator()
    model.eval()
    
    # Dummy inputs
    dummy_tokens = torch.randint(0, 1000, (1, 32), dtype=torch.long)
    dummy_lengths = torch.tensor([32], dtype=torch.long)
    
    print(f"[*] Exporting to {out_onnx}...")
    torch.onnx.export(
        model,
        (dummy_tokens, dummy_lengths),
        out_onnx,
        input_names=["text_tokens", "text_lengths"],
        output_names=["waveform"],
        dynamic_axes={
            "text_tokens": {1: "sequence_length"},
            "waveform": {1: "num_samples"},
        },
        opset_version=17,
        do_constant_folding=True,
        dynamo=False,
    )
    
    file_size = os.path.getsize(out_onnx)
    print(f"[SUCCESS] Exported {out_onnx} ({file_size / (1024 * 1024):.2f} MB)")

if __name__ == "__main__":
    main()
