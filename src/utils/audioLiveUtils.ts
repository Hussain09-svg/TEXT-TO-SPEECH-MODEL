/**
 * Utility functions for Gemini Live API real-time audio handling
 * - Input: 16kHz 16-bit Mono PCM encoded in Base64
 * - Output: 24kHz 16-bit Mono PCM decoded to Web Audio AudioBuffer
 */

/**
 * Resamples and converts Float32Array channel data to 16-bit PCM ArrayBuffer
 */
export function float32ToInt16Pcm(float32Array: Float32Array): Int16Array {
  const int16Array = new Int16Array(float32Array.length);
  for (let i = 0; i < float32Array.length; i++) {
    const s = Math.max(-1, Math.min(1, float32Array[i]));
    int16Array[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return int16Array;
}

/**
 * Converts an Int16Array to a base64 string
 */
export function int16ToBase64(int16Array: Int16Array): string {
  let binary = "";
  const bytes = new Uint8Array(int16Array.buffer);
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Decodes 16-bit PCM base64 string at 24000Hz into an AudioBuffer
 */
export function decodePcmToAudioBuffer(
  audioCtx: AudioContext,
  base64Pcm: string,
  sampleRate = 24000
): AudioBuffer {
  const binary = atob(base64Pcm);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(int16.length);

  for (let i = 0; i < int16.length; i++) {
    float32[i] = int16[i] / (int16[i] < 0 ? 32768 : 32767);
  }

  const audioBuffer = audioCtx.createBuffer(1, float32.length, sampleRate);
  audioBuffer.copyToChannel(float32, 0);
  return audioBuffer;
}

/**
 * Audio Queue Manager for seamlessly playing back continuous chunks from Live API
 */
export class LiveAudioQueue {
  private ctx: AudioContext;
  private nextPlayTime: number = 0;
  private activeSources: AudioBufferSourceNode[] = [];

  constructor(ctx: AudioContext) {
    this.ctx = ctx;
  }

  enqueue(audioBuffer: AudioBuffer, onEnded?: () => void) {
    if (this.ctx.state === "suspended") {
      this.ctx.resume();
    }

    const source = this.ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(this.ctx.destination);

    const currentTime = this.ctx.currentTime;
    const startTime = Math.max(currentTime, this.nextPlayTime);
    source.start(startTime);
    this.nextPlayTime = startTime + audioBuffer.duration;

    this.activeSources.push(source);
    source.onended = () => {
      const idx = this.activeSources.indexOf(source);
      if (idx !== -1) {
        this.activeSources.splice(idx, 1);
      }
      onEnded?.();
    };
  }

  stopAll() {
    for (const src of this.activeSources) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // already stopped
      }
    }
    this.activeSources = [];
    this.nextPlayTime = 0;
  }

  isPlaying(): boolean {
    return this.activeSources.length > 0;
  }
}
