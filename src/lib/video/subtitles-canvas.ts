/**
 * Client-Side Khmer Subtitle Canvas Burning Engine
 * Renders video frames + stylized Khmer subtitles (Kantumruy Pro, Battambang, Moul, Siemreap)
 * Exports burned-in MP4 video via HTML5 Canvas MediaRecorder API or WebCodecs
 */

export interface SubtitleStyle {
  fontFamily: 'Kantumruy Pro' | 'Battambang' | 'Moul' | 'Siemreap';
  fontSize: number;
  textColor: string;
  outlineColor: string;
  outlineWidth: number;
  boxColor: string;
  boxOpacity: number;
  position: 'bottom' | 'top' | 'middle';
  yOffsetPercent: number; // e.g. 85%
}

export const DEFAULT_SUBTITLE_STYLE: SubtitleStyle = {
  fontFamily: 'Kantumruy Pro',
  fontSize: 28,
  textColor: '#FFFFFF',
  outlineColor: '#000000',
  outlineWidth: 4,
  boxColor: '#000000',
  boxOpacity: 0.5,
  position: 'bottom',
  yOffsetPercent: 88,
};

export interface SubtitleItem {
  id: number;
  startTime: number;
  endTime: number;
  text: string;
}

/**
 * Render stylized Khmer subtitle onto a 2D canvas context
 */
export function drawSubtitleOnCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  text: string,
  style: SubtitleStyle
) {
  if (!text || !text.trim()) return;

  ctx.save();
  ctx.font = `600 ${style.fontSize}px "${style.fontFamily}", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const x = width / 2;
  const y = height * (style.yOffsetPercent / 100);

  const metrics = ctx.measureText(text);
  const textWidth = metrics.width;
  const paddingX = 16;
  const paddingY = 10;
  const boxHeight = style.fontSize + paddingY * 2;
  const boxWidth = textWidth + paddingX * 2;

  // Draw background box if opacity > 0
  if (style.boxOpacity > 0) {
    ctx.save();
    ctx.globalAlpha = style.boxOpacity;
    ctx.fillStyle = style.boxColor;
    ctx.beginPath();
    ctx.roundRect(x - boxWidth / 2, y - boxHeight / 2, boxWidth, boxHeight, 8);
    ctx.fill();
    ctx.restore();
  }

  // Draw outline stroke
  if (style.outlineWidth > 0) {
    ctx.strokeStyle = style.outlineColor;
    ctx.lineWidth = style.outlineWidth;
    ctx.lineJoin = 'round';
    ctx.strokeText(text, x, y);
  }

  // Draw fill text
  ctx.fillStyle = style.textColor;
  ctx.fillText(text, x, y);

  ctx.restore();
}

/**
 * Burn subtitles into video and record output MP4/WebM blob
 */
export async function burnSubtitlesToVideo(
  videoElement: HTMLVideoElement,
  subtitles: SubtitleItem[],
  style: SubtitleStyle,
  onProgress?: (percent: number) => void
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    canvas.width = videoElement.videoWidth || 1280;
    canvas.height = videoElement.videoHeight || 720;
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      reject(new Error('Canvas 2D context not available'));
      return;
    }

    const stream = canvas.captureStream(30);

    // Capture audio from video element if available
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const source = audioCtx.createMediaElementSource(videoElement);
      const dest = audioCtx.createMediaStreamDestination();
      source.connect(dest);
      source.connect(audioCtx.destination);
      if (dest.stream.getAudioTracks().length > 0) {
        stream.addTrack(dest.stream.getAudioTracks()[0]);
      }
    } catch (e) {
      console.warn('[Audio Capture Warning]:', e);
    }

    const mimeType = MediaRecorder.isTypeSupported('video/mp4;codecs=avc1')
      ? 'video/mp4;codecs=avc1'
      : MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';

    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4500000 });
    const chunks: Blob[] = [];

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };

    recorder.onstop = () => {
      const finalBlob = new Blob(chunks, { type: mimeType });
      resolve(finalBlob);
    };

    recorder.onerror = (err) => reject(err);

    const originalTime = videoElement.currentTime;
    videoElement.currentTime = 0;

    recorder.start(100);

    const duration = videoElement.duration || 10;
    let animId: number;

    const renderFrame = () => {
      if (videoElement.ended || videoElement.currentTime >= duration) {
        recorder.stop();
        videoElement.currentTime = originalTime;
        cancelAnimationFrame(animId);
        return;
      }

      ctx.drawImage(videoElement, 0, 0, canvas.width, canvas.height);

      const currentTime = videoElement.currentTime;
      const activeSubtitle = subtitles.find(
        (s) => currentTime >= s.startTime && currentTime <= s.endTime
      );

      if (activeSubtitle) {
        drawSubtitleOnCanvas(ctx, canvas.width, canvas.height, activeSubtitle.text, style);
      }

      if (onProgress) {
        onProgress(Math.min(100, Math.round((currentTime / duration) * 100)));
      }

      animId = requestAnimationFrame(renderFrame);
    };

    videoElement.play().then(() => {
      animId = requestAnimationFrame(renderFrame);
    }).catch(reject);
  });
}

