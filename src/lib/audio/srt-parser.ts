export interface SubtitleCue {
  id: number;
  startTime: number; // in seconds
  endTime: number;   // in seconds
  text: string;
}

/**
 * Format seconds into mm:ss format for studio audio players
 */
export function formatTime(seconds: number): string {
  if (isNaN(seconds) || seconds < 0) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Format seconds into SRT format (HH:MM:SS,mmm)
 */
export function formatSRTTimestamp(seconds: number): string {
  const date = new Date(seconds * 1000);
  const hh = String(Math.floor(seconds / 3600)).padStart(2, '0');
  const mm = String(date.getUTCMinutes()).padStart(2, '0');
  const ss = String(date.getUTCSeconds()).padStart(2, '0');
  const mmm = String(date.getUTCMilliseconds()).padStart(3, '0');
  return `${hh}:${mm}:${ss},${mmm}`;
}

/**
 * Format seconds into VTT format (HH:MM:SS.mmm)
 */
export function formatVTTTimestamp(seconds: number): string {
  return formatSRTTimestamp(seconds).replace(',', '.');
}

/**
 * Parse an SRT string into an array of SubtitleCues
 */
export function parseSRT(srtContent: string): SubtitleCue[] {
  const cues: SubtitleCue[] = [];
  const normalized = srtContent.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const blocks = normalized.trim().split(/\n\s*\n/);

  for (const block of blocks) {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2) continue;

    let timeLineIdx = 1;
    if (lines[0].includes('-->')) {
      timeLineIdx = 0;
    }

    const timeLine = lines[timeLineIdx];
    const timeMatch = timeLine.match(/(\d{2}:\d{2}:\d{2}[,\.]\d{3})\s*-->\s*(\d{2}:\d{2}:\d{2}[,\.]\d{3})/);
    if (!timeMatch) continue;

    const startTime = parseTimeToSeconds(timeMatch[1]);
    const endTime = parseTimeToSeconds(timeMatch[2]);
    const text = lines.slice(timeLineIdx + 1).join('\n');

    cues.push({
      id: cues.length + 1,
      startTime,
      endTime,
      text,
    });
  }

  return cues;
}

function parseTimeToSeconds(timeStr: string): number {
  const [hms, ms] = timeStr.replace(',', '.').split('.');
  const [h, m, s] = hms.split(':').map((v) => parseInt(v, 10));
  const mill = ms ? parseInt(ms.padEnd(3, '0'), 10) : 0;
  return h * 3600 + m * 60 + s + mill / 1000;
}

/**
 * Generate standard .srt file content
 */
export function exportSRT(cues: SubtitleCue[]): string {
  return cues
    .map((cue, idx) => {
      const start = formatSRTTimestamp(cue.startTime);
      const end = formatSRTTimestamp(cue.endTime);
      return `${idx + 1}\n${start} --> ${end}\n${cue.text}\n`;
    })
    .join('\n');
}

/**
 * Generate standard .vtt file content
 */
export function exportVTT(cues: SubtitleCue[]): string {
  const body = cues
    .map((cue) => {
      const start = formatVTTTimestamp(cue.startTime);
      const end = formatVTTTimestamp(cue.endTime);
      return `${start} --> ${end}\n${cue.text}\n`;
    })
    .join('\n');
  return `WEBVTT\n\n${body}`;
}

/**
 * Automatically create timed subtitle cues from Khmer sentences based on total audio duration
 */
export function alignScriptToDuration(
  scriptText: string,
  totalDuration: number
): SubtitleCue[] {
  // Split by Khmer Khan (។), Bariyoosan (៕), newlines, or commas
  const sentences = scriptText
    .split(/([។៕\n]+)/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && !/^[។៕\n]+$/.test(s));

  if (sentences.length === 0) {
    return [
      {
        id: 1,
        startTime: 0,
        endTime: totalDuration || 3.0,
        text: scriptText,
      },
    ];
  }

  const totalLength = sentences.reduce((sum, s) => sum + s.length, 0);
  let currentTime = 0;
  const cues: SubtitleCue[] = [];

  for (let i = 0; i < sentences.length; i++) {
    const s = sentences[i];
    const proportion = s.length / Math.max(1, totalLength);
    const cueDuration = Math.max(1.2, totalDuration * proportion);
    const endTime = Math.min(totalDuration, currentTime + cueDuration);

    cues.push({
      id: i + 1,
      startTime: currentTime,
      endTime,
      text: s,
    });

    currentTime = endTime;
  }

  return cues;
}
