import express from "express";
import http from "http";
import path from "path";
import { GoogleGenAI, Modality, GenerateVideosOperation } from "@google/genai";
import { WebSocketServer, WebSocket } from "ws";
import dotenv from "dotenv";

dotenv.config();

/**
 * Creates a standard RIFF WAV header for 16-bit mono PCM at the given sample rate.
 */
function pcmToWav(pcmBuffer: Buffer, sampleRate = 24000, numChannels = 1, bitsPerSample = 16): Buffer {
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = pcmBuffer.length;
  const chunkSize = 36 + dataSize;

  const header = Buffer.alloc(44);

  // ChunkID: "RIFF"
  header.write("RIFF", 0);
  // ChunkSize
  header.writeUInt32LE(chunkSize, 4);
  // Format: "WAVE"
  header.write("WAVE", 8);

  // Subchunk1ID: "fmt "
  header.write("fmt ", 12);
  // Subchunk1Size (16 for PCM)
  header.writeUInt32LE(16, 16);
  // AudioFormat (1 for PCM)
  header.writeUInt16LE(1, 20);
  // NumChannels
  header.writeUInt16LE(numChannels, 22);
  // SampleRate
  header.writeUInt32LE(sampleRate, 24);
  // ByteRate
  header.writeUInt32LE(byteRate, 28);
  // BlockAlign
  header.writeUInt16LE(blockAlign, 32);
  // BitsPerSample
  header.writeUInt16LE(bitsPerSample, 34);

  // Subchunk2ID: "data"
  header.write("data", 36);
  // Subchunk2Size
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, pcmBuffer]);
}

// Lazy initialization of Gemini client
let aiClient: GoogleGenAI | null = null;
function getAI(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not configured in the environment.");
    }
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

// Simple in-memory LRU-like cache for generated audio
interface CachedAudio {
  audioUrl: string;
  rawPcmBase64: string;
  duration: number;
  sampleRate: number;
  voice: string;
  timestamp: number;
}
const audioCache = new Map<string, CachedAudio>();
const MAX_CACHE_SIZE = 100;

function getCacheKey(obj: any): string {
  return JSON.stringify(obj);
}

function setCachedAudio(key: string, data: Omit<CachedAudio, "timestamp">) {
  if (audioCache.size >= MAX_CACHE_SIZE) {
    const firstKey = audioCache.keys().next().value;
    if (firstKey) audioCache.delete(firstKey);
  }
  audioCache.set(key, { ...data, timestamp: Date.now() });
}

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const PORT = 3000;

  // Support JSON and base64 payloads up to 35MB for images
  app.use(express.json({ limit: "35mb" }));

  // API Health
  app.get("/api/health", (req, res) => {
    res.json({
      status: "ok",
      hasApiKey: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  // TTS Generation Endpoint
  app.post("/api/tts/generate", async (req, res) => {
    try {
      const {
        text,
        voice = "Aoede",
        tonePrompt = "",
        isMultiSpeaker = false,
        speaker1 = { name: "Speaker 1", voice: "Aoede" },
        speaker2 = { name: "Speaker 2", voice: "Puck" },
      } = req.body;

      if (!text || typeof text !== "string" || !text.trim()) {
        res.status(400).json({ error: "Text is required for speech synthesis." });
        return;
      }

      const cacheKey = getCacheKey({
        text: text.trim(),
        voice,
        tonePrompt: tonePrompt.trim(),
        isMultiSpeaker,
        speaker1: isMultiSpeaker ? speaker1 : undefined,
        speaker2: isMultiSpeaker ? speaker2 : undefined,
      });

      if (audioCache.has(cacheKey)) {
        const cached = audioCache.get(cacheKey)!;
        res.json({
          success: true,
          mimeType: "audio/wav",
          sampleRate: cached.sampleRate,
          duration: cached.duration,
          audioUrl: cached.audioUrl,
          rawPcmBase64: cached.rawPcmBase64,
          voice: cached.voice,
          cached: true,
        });
        return;
      }

      const ai = getAI();

      let prompt = text.trim();
      let speechConfig: any;

      if (isMultiSpeaker) {
        prompt = `TTS the following conversation between ${speaker1.name} and ${speaker2.name}:\n${prompt}`;
        speechConfig = {
          multiSpeakerVoiceConfig: {
            speakerVoiceConfigs: [
              {
                speaker: speaker1.name,
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: speaker1.voice || "Aoede" },
                },
              },
              {
                speaker: speaker2.name,
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: speaker2.voice || "Puck" },
                },
              },
            ],
          },
        };
      } else {
        if (tonePrompt && tonePrompt.trim()) {
          prompt = `${tonePrompt.trim()}: ${prompt}`;
        }
        speechConfig = {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: voice || "Aoede" },
          },
        };
      }

      let response: any;
      try {
        response = await ai.models.generateContent({
          model: "gemini-3.1-flash-tts-preview",
          contents: [{ parts: [{ text: prompt }] }],
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig,
          },
        });
      } catch (geminiErr: any) {
        const errorMsg = geminiErr.message || String(geminiErr);
        const isQuota =
          geminiErr.status === "RESOURCE_EXHAUSTED" ||
          geminiErr.status === 429 ||
          errorMsg.includes("429") ||
          errorMsg.includes("quota") ||
          errorMsg.includes("RESOURCE_EXHAUSTED") ||
          errorMsg.includes("rate-limits");

        if (isQuota) {
          console.warn("Gemini TTS Free Tier quota limit reached:", errorMsg);
          let retryDelay = 20;
          const match = errorMsg.match(/retry in ([0-9.]+)s/i) || errorMsg.match(/retryDelay["']?:\s*["']?(\d+)s/i);
          if (match && match[1]) {
            retryDelay = Math.ceil(parseFloat(match[1]));
          }

          res.status(429).json({
            success: false,
            isQuotaExceeded: true,
            error: "Gemini TTS Free Tier request quota reached. Switch to Browser Instant engine for unlimited high-speed speech synthesis.",
            retryDelay,
            fallbackAvailable: true,
          });
          return;
        }
        throw geminiErr;
      }

      const candidate = response.candidates?.[0];
      const audioPart = candidate?.content?.parts?.find(
        (p: any) => p.inlineData && p.inlineData.data
      );

      if (!audioPart || !audioPart.inlineData?.data) {
        res.status(502).json({
          error: "No audio data was returned by the Gemini TTS service.",
        });
        return;
      }

      const rawBase64 = audioPart.inlineData.data;
      const pcmBuffer = Buffer.from(rawBase64, "base64");
      const wavBuffer = pcmToWav(pcmBuffer, 24000, 1, 16);
      const wavBase64 = wavBuffer.toString("base64");

      const durationSeconds = pcmBuffer.length / (24000 * 2);
      const duration = Number(durationSeconds.toFixed(2));
      const voiceResult = isMultiSpeaker ? `${speaker1.voice} & ${speaker2.voice}` : voice;
      const audioUrl = `data:audio/wav;base64,${wavBase64}`;

      setCachedAudio(cacheKey, {
        audioUrl,
        rawPcmBase64: rawBase64,
        duration,
        sampleRate: 24000,
        voice: voiceResult,
      });

      res.json({
        success: true,
        mimeType: "audio/wav",
        sampleRate: 24000,
        duration,
        audioUrl,
        rawPcmBase64: rawBase64,
        voice: voiceResult,
      });
    } catch (err: any) {
      console.error("TTS Generation Error:", err);
      res.status(500).json({
        error: err.message || "Failed to generate speech.",
      });
    }
  });

  // Text Enhance / Script Helper Endpoint
  app.post("/api/tts/enhance-text", async (req, res) => {
    try {
      const { text, mode = "improve" } = req.body;

      if (!text || typeof text !== "string" || !text.trim()) {
        res.status(400).json({ error: "Text is required." });
        return;
      }

      const ai = getAI();

      let systemInstruction = "You are a professional voiceover copywriter and script editor.";
      let userPrompt = "";

      if (mode === "viral-reels") {
        systemInstruction =
          "You are an expert social media creator specializing in viral Instagram Reels and YouTube Shorts. Rewrite the text into a punchy, high-energy hook and script that grabs attention within the first 2 seconds.";
        userPrompt = `Rewrite this script into a viral reel/shorts hook with high enthusiasm:\n"${text}"`;
      } else if (mode === "hindi-reels") {
        systemInstruction =
          "You are a top Indian content creator. Translate or rewrite the text into natural, lively conversational Hindi (Devanagari script) optimized for Instagram Reels and Shorts voiceovers.";
        userPrompt = `Rewrite into engaging Hindi (हिंदी देवनागरी) for a viral reel:\n"${text}"`;
      } else if (mode === "hinglish-reels") {
        systemInstruction =
          "You are a popular Indian tech and lifestyle influencer. Rewrite the text into catchy, modern Hinglish (Romanized Hindi + English) that sounds super lively, conversational, and energetic.";
        userPrompt = `Rewrite in trendy Hinglish creator style for Reels/Shorts:\n"${text}"`;
      } else if (mode === "dialogue") {
        systemInstruction =
          "Convert the following text into an engaging two-person dialogue formatted as:\nPerson A: ...\nPerson B: ...";
        userPrompt = `Convert this text into a natural two-speaker conversation:\n"${text}"`;
      } else if (mode === "dramatic") {
        systemInstruction =
          "Rewrite the script to be cinematic, expressive, and dramatic for audio narration.";
        userPrompt = `Rewrite for expressive dramatic voiceover:\n"${text}"`;
      } else if (mode === "concise") {
        systemInstruction =
          "Polish and condense the text for crisp, clear, and impactful speech delivery.";
        userPrompt = `Make concise and punchy for TTS:\n"${text}"`;
      } else if (mode === "podcast") {
        systemInstruction =
          "Format this into a warm, inviting podcast style intro or segment.";
        userPrompt = `Rewrite in podcast host style:\n"${text}"`;
      } else {
        systemInstruction =
          "Polish the text for natural rhythm, pronunciation clarity, and smooth cadence in speech synthesis.";
        userPrompt = `Improve for natural speech delivery:\n"${text}"`;
      }

      const response = await ai.models.generateContent({
        model: "gemini-3.7-flash",
        contents: userPrompt,
        config: {
          systemInstruction,
          temperature: 0.7,
        },
      });

      res.json({
        success: true,
        enhancedText: response.text || text,
      });
    } catch (err: any) {
      console.error("Text enhancement error:", err);
      res.status(500).json({
        error: err.message || "Failed to enhance text.",
      });
    }
  });

  // ==========================================
  // VEO VIDEO GENERATION ENDPOINTS
  // Model: veo-3.1-fast-generate-preview
  // Aspect ratios: 16:9 (landscape) or 9:16 (portrait)
  // ==========================================

  // 1. Start Veo Video Generation
  app.post("/api/video/generate", async (req, res) => {
    try {
      const {
        imageBase64,
        mimeType = "image/png",
        prompt,
        aspectRatio = "16:9",
        resolution = "720p",
      } = req.body;

      if (!imageBase64 || typeof imageBase64 !== "string") {
        res.status(400).json({ error: "Image base64 data is required to animate into video." });
        return;
      }

      const ai = getAI();
      const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z+]+;base64,/, "");

      const validAspect = aspectRatio === "9:16" ? "9:16" : "16:9";
      const validResolution = resolution === "1080p" ? "1080p" : "720p";
      const animationPrompt =
        prompt && prompt.trim()
          ? prompt.trim()
          : "Smooth cinematic subtle camera motion and natural environmental animation bringing this scene to life with realistic depth";

      console.log(`Starting Veo generation with model veo-3.1-fast-generate-preview, aspect: ${validAspect}, res: ${validResolution}`);

      const operation = await ai.models.generateVideos({
        model: "veo-3.1-fast-generate-preview",
        prompt: animationPrompt,
        image: {
          imageBytes: cleanBase64,
          mimeType: mimeType || "image/png",
        },
        config: {
          numberOfVideos: 1,
          resolution: validResolution,
          aspectRatio: validAspect,
        },
      });

      console.log("Veo operation created:", operation.name);
      res.json({
        success: true,
        operationName: operation.name,
      });
    } catch (err: any) {
      console.error("Veo Video Generation Error:", err);
      res.status(500).json({
        error: err.message || "Failed to initiate video generation with Veo.",
      });
    }
  });

  // 2. Poll Veo Video Status
  app.post("/api/video/status", async (req, res) => {
    try {
      const { operationName } = req.body;
      if (!operationName) {
        res.status(400).json({ error: "operationName is required to check status." });
        return;
      }

      const ai = getAI();
      const op = new GenerateVideosOperation();
      op.name = operationName;
      const updated = await ai.operations.getVideosOperation({ operation: op });

      res.json({
        done: Boolean(updated.done),
        error: updated.error ? (updated.error.message || JSON.stringify(updated.error)) : null,
      });
    } catch (err: any) {
      console.error("Veo Video Status Error:", err);
      res.status(500).json({
        error: err.message || "Failed to check video generation status.",
      });
    }
  });

  // 3. Download / Stream Veo Video
  app.post("/api/video/download", async (req, res) => {
    try {
      const { operationName } = req.body;
      if (!operationName) {
        res.status(400).json({ error: "operationName is required for download." });
        return;
      }

      const ai = getAI();
      const op = new GenerateVideosOperation();
      op.name = operationName;
      const updated = await ai.operations.getVideosOperation({ operation: op });

      const uri = updated.response?.generatedVideos?.[0]?.video?.uri;
      if (!uri) {
        res.status(404).json({ error: "Generated video URI not found or video is still processing." });
        return;
      }

      const apiKey = process.env.GEMINI_API_KEY;
      const videoRes = await fetch(uri, {
        headers: { "x-goog-api-key": apiKey! },
      });

      if (!videoRes.ok) {
        throw new Error(`Failed to download video stream: ${videoRes.statusText}`);
      }

      res.setHeader("Content-Type", "video/mp4");
      res.setHeader("Content-Disposition", 'attachment; filename="veo-animated-video.mp4"');

      const arrayBuffer = await videoRes.arrayBuffer();
      res.send(Buffer.from(arrayBuffer));
    } catch (err: any) {
      console.error("Veo Video Download Error:", err);
      res.status(500).json({
        error: err.message || "Failed to download generated video.",
      });
    }
  });

  // ==========================================
  // GEMINI LIVE API WEBSOCKET HANDLER
  // Model: gemini-3.8-live
  // Real-time audio streaming (in: 16kHz PCM, out: 24kHz PCM)
  // ==========================================
  const wss = new WebSocketServer({ server, path: "/live" });

  wss.on("connection", (clientWs: WebSocket) => {
    console.log("Client connected to Gemini Live WebSocket");
    let liveSession: any = null;

    clientWs.on("message", async (rawData: any) => {
      try {
        const msg = JSON.parse(rawData.toString());

        // 1. Session Initialization
        if (msg.type === "start") {
          const voiceName = msg.voice || "Zephyr";
          const systemInstruction =
            msg.systemInstruction ||
            "You are a friendly, expressive, and conversational voice AI assistant. Keep responses natural, concise, and engaging for spoken conversation. Speak clearly and warmly.";

          console.log(`Connecting to Gemini Live API (gemini-3.8-live) with voice: ${voiceName}...`);
          const ai = getAI();

          try {
            liveSession = await ai.live.connect({
              model: "gemini-3.8-live",
              config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName },
                  },
                },
                systemInstruction,
              },
              callbacks: {
                onmessage: (serverMsg: any) => {
                  const parts = serverMsg.serverContent?.modelTurn?.parts;
                  const audioPart = parts?.find((p: any) => p.inlineData?.data);
                  const textPart = parts?.find((p: any) => p.text);

                  if (audioPart?.inlineData?.data) {
                    clientWs.send(
                      JSON.stringify({
                        type: "audio",
                        audio: audioPart.inlineData.data,
                        text: textPart?.text || "",
                      })
                    );
                  }

                  if (serverMsg.serverContent?.turnComplete) {
                    clientWs.send(JSON.stringify({ type: "turnComplete" }));
                  }

                  if (serverMsg.serverContent?.interrupted) {
                    clientWs.send(JSON.stringify({ type: "interrupted" }));
                  }
                },
                onclose: () => {
                  console.log("Gemini Live session closed");
                  if (clientWs.readyState === WebSocket.OPEN) {
                    clientWs.send(JSON.stringify({ type: "closed" }));
                  }
                },
                onerror: (err: any) => {
                  console.error("Gemini Live callback error:", err);
                  if (clientWs.readyState === WebSocket.OPEN) {
                    clientWs.send(
                      JSON.stringify({
                        type: "error",
                        error: err.message || "Live API error occurred.",
                      })
                    );
                  }
                },
              },
            });

            clientWs.send(JSON.stringify({ type: "session_ready", voice: voiceName }));
            console.log("Gemini Live session successfully established!");
          } catch (connErr: any) {
            console.error("Failed to connect to Live API:", connErr);
            clientWs.send(
              JSON.stringify({
                type: "error",
                error: connErr.message || "Failed to initialize Gemini Live session.",
              })
            );
          }
          return;
        }

        // 2. Realtime PCM Audio Chunk from Client Mic
        if (msg.type === "audio" && msg.audio) {
          if (liveSession) {
            liveSession.sendRealtimeInput({
              audio: {
                data: msg.audio,
                mimeType: "audio/pcm;rate=16000",
              },
            });
          }
          return;
        }

        // 3. Text Input Turn
        if (msg.type === "text" && msg.text) {
          if (liveSession) {
            liveSession.send({
              clientContent: {
                turns: [
                  {
                    role: "user",
                    parts: [{ text: msg.text }],
                  },
                ],
                turnComplete: true,
              },
            });
          }
          return;
        }

        // 4. Session Stop
        if (msg.type === "stop") {
          if (liveSession) {
            try {
              liveSession.close();
            } catch {}
            liveSession = null;
          }
          clientWs.send(JSON.stringify({ type: "stopped" }));
          return;
        }
      } catch (err: any) {
        console.error("Live message dispatch error:", err);
        if (clientWs.readyState === WebSocket.OPEN) {
          clientWs.send(JSON.stringify({ type: "error", error: err.message }));
        }
      }
    });

    clientWs.on("close", () => {
      console.log("Client disconnected from Live WebSocket");
      if (liveSession) {
        try {
          liveSession.close();
        } catch {}
        liveSession = null;
      }
    });

    clientWs.on("error", (err) => {
      console.error("Client WebSocket error:", err);
    });
  });

  // Vite middleware in dev or static files in production
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`AI Studio Full-Stack Server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Server fatal error:", err);
});
