#!/usr/bin/env python3
"""
Official OpenBMB VoxCPM2 Model Downloader
Downloads genuine foundation model weights (model.safetensors, 4.58 GB)
directly from official Hugging Face repository: openbmb/VoxCPM2.
Supports resumable chunked downloads with automatic retry and JSON progress output.
"""

import os
import sys
import time
import json
import requests

MODEL_REPO_URL = "https://huggingface.co/openbmb/VoxCPM2/resolve/main/model.safetensors"
EXPECTED_SIZE = 4580080592  # Exact official model.safetensors size (4.58 GB)
TARGET_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "official_voxcpm2")
TARGET_FILE = os.path.join(TARGET_DIR, "model.safetensors")
PART_FILE = TARGET_FILE + ".part"

def download_with_resume(max_retries=100):
    os.makedirs(TARGET_DIR, exist_ok=True)

    # Check if already fully downloaded
    if os.path.exists(TARGET_FILE):
        actual_size = os.path.getsize(TARGET_FILE)
        if actual_size >= EXPECTED_SIZE:
            print(json.dumps({
                "status": "already_downloaded",
                "downloaded": actual_size,
                "total": actual_size,
                "percent": 100.0,
                "file": TARGET_FILE
            }), flush=True)
            return True

    retries = 0
    while retries < max_retries:
        existing_bytes = os.path.getsize(PART_FILE) if os.path.exists(PART_FILE) else 0

        if existing_bytes >= EXPECTED_SIZE:
            if os.path.exists(TARGET_FILE):
                os.remove(TARGET_FILE)
            os.replace(PART_FILE, TARGET_FILE)
            print(json.dumps({
                "status": "completed",
                "downloaded": EXPECTED_SIZE,
                "total": EXPECTED_SIZE,
                "percent": 100.0,
                "file": TARGET_FILE
            }), flush=True)
            return True

        headers = {
            "User-Agent": "AanAI-VoxCPM2-OfficialDownloader/1.0"
        }
        if existing_bytes > 0:
            headers["Range"] = f"bytes={existing_bytes}-"
            print(f"[*] Resuming download from byte {existing_bytes} ({existing_bytes / (1024**2):.1f} MB)...", file=sys.stderr, flush=True)

        try:
            response = requests.get(MODEL_REPO_URL, headers=headers, stream=True, timeout=30)
            
            if response.status_code == 206:
                content_range = response.headers.get("Content-Range", "")
                total_bytes = int(content_range.split("/")[-1]) if "/" in content_range else EXPECTED_SIZE
                mode = "ab"
            elif response.status_code == 200:
                total_bytes = int(response.headers.get("Content-Length", EXPECTED_SIZE))
                existing_bytes = 0
                mode = "wb"
            elif response.status_code == 416:
                if existing_bytes >= EXPECTED_SIZE:
                    if os.path.exists(TARGET_FILE):
                        os.remove(TARGET_FILE)
                    os.replace(PART_FILE, TARGET_FILE)
                    print(json.dumps({
                        "status": "completed",
                        "downloaded": EXPECTED_SIZE,
                        "total": EXPECTED_SIZE,
                        "percent": 100.0,
                        "file": TARGET_FILE
                    }), flush=True)
                    return True
                else:
                    existing_bytes = 0
                    mode = "wb"
                    response = requests.get(MODEL_REPO_URL, stream=True, timeout=30)
                    total_bytes = int(response.headers.get("Content-Length", EXPECTED_SIZE))
            else:
                response.raise_for_status()

            downloaded = existing_bytes
            last_log_time = time.time()
            last_downloaded = downloaded

            with open(PART_FILE, mode) as f:
                for chunk in response.iter_content(chunk_size=4 * 1024 * 1024):
                    if chunk:
                        f.write(chunk)
                        downloaded += len(chunk)
                        now = time.time()
                        elapsed = now - last_log_time
                        if elapsed >= 1.0 or downloaded >= total_bytes:
                            speed = ((downloaded - last_downloaded) / elapsed) / (1024 * 1024) if elapsed > 0 else 0.0
                            pct = round((downloaded / total_bytes) * 100, 1) if total_bytes > 0 else 0
                            print(json.dumps({
                                "status": "downloading",
                                "downloaded": downloaded,
                                "total": total_bytes,
                                "percent": pct,
                                "speed_mbps": round(speed, 2)
                            }), flush=True)
                            last_log_time = now
                            last_downloaded = downloaded

            if downloaded >= total_bytes:
                if os.path.exists(TARGET_FILE):
                    os.remove(TARGET_FILE)
                os.replace(PART_FILE, TARGET_FILE)
                print(json.dumps({
                    "status": "completed",
                    "downloaded": downloaded,
                    "total": total_bytes,
                    "percent": 100.0,
                    "file": TARGET_FILE
                }), flush=True)
                return True

        except Exception as e:
            retries += 1
            print(f"[!] Network interrupted ({e}). Auto-retrying ({retries}/{max_retries}) in 2s...", file=sys.stderr, flush=True)
            time.sleep(2)

    return False

if __name__ == "__main__":
    success = download_with_resume()
    if not success:
        sys.exit(1)
