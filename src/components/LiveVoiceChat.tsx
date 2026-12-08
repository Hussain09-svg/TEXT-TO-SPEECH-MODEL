import React, { useState, useEffect, useRef } from "react";
import {
  Mic,
  MicOff,
  Radio,
  Volume2,
  VolumeX,
  Sparkles,
  RotateCcw,
  AlertCircle,
  MessageSquare,
  Bot,
  User,
  Send,
  Sliders,
  CheckCircle2,
  PhoneCall,
  PhoneOff,
} from "lucide-react";
import {
  GeminiVoiceName,
  LiveStatus,
  LiveChatMessage,
} from "../types";
import {
  float32ToInt16Pcm,
  int16ToBase64,
  decodePcmToAudioBuffer,
  LiveAudioQueue,
} from "../utils/audioLiveUtils";

const LIVE_VOICES: { name: GeminiVoiceName; label: string; desc: string }[] = [
  { name: "Zephyr", label: "Zephyr", desc: "Warm, balanced, calm delivery" },
  { name: "Aoede", label: "Aoede", desc: "Expressive, luminous, upbeat" },
  { name: "Puck", label: "Puck", desc: "Playful, energetic, vibrant" },
  { name: "Charon", label: "Charon", desc: "Deep, authoritative, cinematic" },
  { name: "Kore", label: "Kore", desc: "Gentle, soothing, articulate" },
  { name: "Fenrir", label: "Fenrir", desc: "Bold, textured, resonant" },
];

const PERSONA_PRESETS = [
  {
    id: "friendly-assistant",
    label: "Friendly Assistant",
    prompt:
      "You are a warm, witty, and engaging conversational companion. Keep your answers concise, natural, and friendly for spoken audio conversation.",
  },
  {
    id: "creative-storyteller",
    label: "Creative Storyteller",
    prompt:
      "You are an imaginative storyteller. Engage the user in interactive tales, voice roleplay, and dramatic narration with expressive inflection.",
  },
  {
    id: "language-coach",
    label: "Language Coach",
    prompt:
      "You are a patient and encouraging language tutor. Help the user practice conversational pronunciation, vocabulary, and sentence structures naturally.",
  },
  {
    id: "brainstorm-partner",
    label: "Brainstorming Partner",
    prompt:
      "You are a sharp, enthusiastic creative collaborator. Challenge assumptions, offer fresh angles, and rapidly bounce ideas back and forth.",
  },
];

export const LiveVoiceChat: React.FC = () => {
  const [status, setStatus] = useState<LiveStatus>("disconnected");
  const [selectedVoice, setSelectedVoice] = useState<GeminiVoiceName>("Zephyr");
  const [selectedPersonaId, setSelectedPersonaId] = useState<string>("friendly-assistant");
  const [customPrompt, setCustomPrompt] = useState<string>(PERSONA_PRESETS[0].prompt);
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [isMicMuted, setIsMicMuted] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Conversation turns
  const [messages, setMessages] = useState<LiveChatMessage[]>([
    {
      id: "welcome",
      sender: "gemini",
      text: "Hello! I am connected via the Gemini 3.8 Live API. Tap 'Start Voice Conversation' and speak freely — I will respond with real-time natural voice.",
      timestamp: Date.now(),
    },
  ]);
  const [textInput, setTextInput] = useState<string>("");

  // Audio Visualizer states
  const [userAudioLevel, setUserAudioLevel] = useState<number>(0);
  const [aiAudioLevel, setAiAudioLevel] = useState<number>(0);

  // References
  const wsRef = useRef<WebSocket | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const audioQueueRef = useRef<LiveAudioQueue | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const micAnalyserRef = useRef<AnalyserNode | null>(null);
  const isMicMutedRef = useRef<boolean>(false);
  const animFrameRef = useRef<number | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  // Keep mute ref in sync
  useEffect(() => {
    isMicMutedRef.current = isMicMuted;
  }, [isMicMuted]);

  // Auto-scroll chat history
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      disconnectSession();
    };
  }, []);

  const startVoiceConversation = async () => {
    try {
      setErrorMessage(null);
      setStatus("connecting");

      // 1. Initialize Output Audio Context
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const outCtx = new AudioCtx({ sampleRate: 24000 });
      if (outCtx.state === "suspended") {
        await outCtx.resume();
      }
      outputAudioCtxRef.current = outCtx;
      audioQueueRef.current = new LiveAudioQueue(outCtx);

      // 2. Request user microphone
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      micStreamRef.current = stream;

      // 3. Connect to WebSocket on server
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsUrl = `${protocol}//${window.location.host}/live`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log("WebSocket connected, sending start message...");
        ws.send(
          JSON.stringify({
            type: "start",
            voice: selectedVoice,
            systemInstruction: customPrompt,
          })
        );
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);

          if (data.type === "session_ready") {
            setStatus("listening");
            setupMicProcessor(stream);
            setMessages((prev) => [
              ...prev,
              {
                id: String(Date.now()),
                sender: "gemini",
                text: `Connected to Gemini Live with voice ${data.voice || selectedVoice}. Start talking!`,
                timestamp: Date.now(),
              },
            ]);
          }

          if (data.type === "audio" && data.audio) {
            setStatus("speaking");
            setAiAudioLevel(0.75);

            if (outCtx && audioQueueRef.current) {
              const buffer = decodePcmToAudioBuffer(outCtx, data.audio, 24000);
              audioQueueRef.current.enqueue(buffer, () => {
                if (audioQueueRef.current && !audioQueueRef.current.isPlaying()) {
                  setStatus("listening");
                  setAiAudioLevel(0);
                }
              });
            }

            // Append live text turn if returned
            if (data.text) {
              setMessages((prev) => {
                const last = prev[prev.length - 1];
                if (last && last.sender === "gemini" && !last.text?.includes("Connected to Gemini Live")) {
                  return [
                    ...prev.slice(0, -1),
                    { ...last, text: (last.text || "") + data.text },
                  ];
                }
                return [
                  ...prev,
                  {
                    id: String(Date.now()),
                    sender: "gemini",
                    text: data.text,
                    timestamp: Date.now(),
                  },
                ];
              });
            }
          }

          if (data.type === "interrupted") {
            console.log("Model turn interrupted by user speech");
            setStatus("interrupted");
            if (audioQueueRef.current) {
              audioQueueRef.current.stopAll();
            }
            setAiAudioLevel(0);
            setTimeout(() => setStatus("listening"), 400);
          }

          if (data.type === "turnComplete") {
            // Finished current response
            if (!audioQueueRef.current?.isPlaying()) {
              setStatus("listening");
              setAiAudioLevel(0);
            }
          }

          if (data.type === "error") {
            console.error("Live API Error:", data.error);
            setErrorMessage(data.error);
            setStatus("error");
          }
        } catch (err: any) {
          console.error("Error parsing message from live websocket:", err);
        }
      };

      ws.onerror = (err) => {
        console.error("Live WebSocket Error:", err);
        setErrorMessage("Connection to Gemini Live server failed. Please check your network or try again.");
        disconnectSession();
      };

      ws.onclose = () => {
        console.log("Live WebSocket closed");
        setStatus("disconnected");
      };
    } catch (err: any) {
      console.error("Failed to start voice conversation:", err);
      setErrorMessage(
        err.name === "NotAllowedError" || err.message?.includes("Permission")
          ? "Microphone access was denied. Please allow microphone permissions in your browser to speak with Gemini Live."
          : (err.message || "Failed to start voice conversation.")
      );
      disconnectSession();
    }
  };

  const setupMicProcessor = (stream: MediaStream) => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const inCtx = new AudioCtx({ sampleRate: 16000 });
      inputAudioCtxRef.current = inCtx;

      const source = inCtx.createMediaStreamSource(stream);
      const analyser = inCtx.createAnalyser();
      analyser.fftSize = 256;
      micAnalyserRef.current = analyser;

      // 4096 buffer size at 16000Hz = ~256ms audio slices
      const processor = inCtx.createScriptProcessor(4096, 1, 1);
      micProcessorRef.current = processor;

      source.connect(analyser);
      analyser.connect(processor);
      processor.connect(inCtx.destination);

      processor.onaudioprocess = (e) => {
        if (isMicMutedRef.current) return;
        if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;

        const inputData = e.inputBuffer.getChannelData(0);
        const pcm16 = float32ToInt16Pcm(inputData);
        const base64Audio = int16ToBase64(pcm16);

        wsRef.current.send(
          JSON.stringify({
            type: "audio",
            audio: base64Audio,
          })
        );
      };

      // Start volume meter loop
      const checkVolume = () => {
        if (micAnalyserRef.current) {
          const dataArray = new Uint8Array(micAnalyserRef.current.frequencyBinCount);
          micAnalyserRef.current.getByteFrequencyData(dataArray);
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) {
            sum += dataArray[i];
          }
          const avg = sum / dataArray.length;
          setUserAudioLevel(Math.min(1, avg / 80));
        }
        animFrameRef.current = requestAnimationFrame(checkVolume);
      };
      checkVolume();
    } catch (err) {
      console.error("Error setting up mic processor:", err);
    }
  };

  const disconnectSession = () => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (audioQueueRef.current) {
      audioQueueRef.current.stopAll();
      audioQueueRef.current = null;
    }
    if (micProcessorRef.current) {
      micProcessorRef.current.disconnect();
      micProcessorRef.current = null;
    }
    if (inputAudioCtxRef.current) {
      inputAudioCtxRef.current.close().catch(() => {});
      inputAudioCtxRef.current = null;
    }
    if (outputAudioCtxRef.current) {
      outputAudioCtxRef.current.close().catch(() => {});
      outputAudioCtxRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((track) => track.stop());
      micStreamRef.current = null;
    }
    if (wsRef.current) {
      try {
        wsRef.current.send(JSON.stringify({ type: "stop" }));
        wsRef.current.close();
      } catch {}
      wsRef.current = null;
    }
    setStatus("disconnected");
    setUserAudioLevel(0);
    setAiAudioLevel(0);
  };

  const handleSendTextMessage = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!textInput.trim()) return;

    const userText = textInput.trim();
    setTextInput("");

    // Add message to chat log
    setMessages((prev) => [
      ...prev,
      {
        id: String(Date.now()),
        sender: "user",
        text: userText,
        timestamp: Date.now(),
      },
    ]);

    // Send via live websocket if connected
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: "text",
          text: userText,
        })
      );
    } else {
      // Connect first or advise user
      setErrorMessage("Please start the Voice Conversation first so Gemini Live can hear and respond to you.");
    }
  };

  return (
    <div className="flex flex-col gap-6 w-full">
      {/* Top Banner & Model Identity */}
      <div className="p-5 rounded-2xl bg-gradient-to-r from-stone-900 via-stone-850 to-stone-900 text-stone-100 shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-300 flex items-center justify-center shrink-0 shadow-inner">
            <Radio className="w-6 h-6 animate-pulse text-amber-400" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                Gemini 3.8 Live Voice Conversation
              </h2>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30 font-semibold">
                gemini-3.8-live
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                Live Bidirectional Audio
              </span>
            </div>
            <p className="text-xs text-stone-300 mt-0.5">
              Natural real-time dialogue with low-latency streaming and seamless interruption handling.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end md:self-auto">
          <button
            type="button"
            onClick={() => setShowSettings(!showSettings)}
            className="px-3 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 text-xs font-medium flex items-center gap-1.5 transition-colors"
          >
            <Sliders className="w-3.5 h-3.5 text-amber-400" />
            <span>Voice & Persona</span>
          </button>
        </div>
      </div>

      {/* Settings Drawer */}
      {showSettings && (
        <div className="p-5 rounded-2xl bg-white border border-stone-200 shadow-sm flex flex-col gap-4 animate-in fade-in duration-200">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-stone-800 uppercase tracking-wider">
              Live Voice & Persona Configuration
            </h3>
            <button
              type="button"
              onClick={() => setShowSettings(false)}
              className="text-xs text-stone-500 hover:text-stone-800 font-medium"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Voice selection */}
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                AI Voice Character
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {LIVE_VOICES.map((v) => (
                  <button
                    key={v.name}
                    type="button"
                    onClick={() => setSelectedVoice(v.name)}
                    className={`p-2.5 rounded-xl border text-left flex flex-col justify-between transition-all ${
                      selectedVoice === v.name
                        ? "border-amber-500 bg-amber-50/70 text-stone-900 shadow-xs ring-1 ring-amber-400"
                        : "border-stone-200 hover:border-stone-300 bg-stone-50/50 text-stone-700"
                    }`}
                  >
                    <span className="text-xs font-bold">{v.label}</span>
                    <span className="text-[10px] text-stone-500 leading-tight mt-1 line-clamp-1">
                      {v.desc}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Persona Presets */}
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                Conversational Role
              </label>
              <div className="grid grid-cols-2 gap-2 mb-2">
                {PERSONA_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelectedPersonaId(p.id);
                      setCustomPrompt(p.prompt);
                    }}
                    className={`p-2 rounded-xl border text-left text-xs font-medium transition-all ${
                      selectedPersonaId === p.id
                        ? "border-stone-800 bg-stone-900 text-white shadow-xs"
                        : "border-stone-200 hover:border-stone-300 bg-white text-stone-700"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <textarea
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                rows={2}
                placeholder="Custom system instructions for Gemini Live..."
                className="w-full text-xs p-2.5 rounded-xl border border-stone-200 bg-stone-50/60 text-stone-800 focus:outline-none focus:ring-1 focus:ring-amber-500 font-sans"
              />
            </div>
          </div>
        </div>
      )}

      {/* Error alert */}
      {errorMessage && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start justify-between gap-3 shadow-xs">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <p className="leading-relaxed">{errorMessage}</p>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-xs font-medium text-rose-700 hover:text-rose-950 underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Interactive Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Interactive Orb & Controls */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="p-6 rounded-2xl bg-white border border-stone-200 shadow-sm flex flex-col items-center justify-center text-center relative overflow-hidden min-h-[380px]">
            {/* Visualizer Aura / Orb */}
            <div className="relative w-44 h-44 flex items-center justify-center my-6">
              {/* Outer pulsing ring for AI speech */}
              <div
                className={`absolute inset-0 rounded-full transition-all duration-300 ${
                  status === "speaking"
                    ? "bg-amber-400/20 scale-125 animate-ping opacity-60"
                    : status === "listening" && userAudioLevel > 0.05
                    ? "bg-emerald-400/20 scale-115 animate-pulse"
                    : "bg-stone-100 scale-100"
                }`}
              />

              {/* Middle dynamic halo */}
              <div
                className={`absolute inset-3 rounded-full transition-all duration-200 ${
                  status === "speaking"
                    ? "bg-gradient-to-tr from-amber-500/30 to-rose-400/30 rotate-12 scale-110"
                    : status === "listening"
                    ? "bg-gradient-to-tr from-emerald-500/20 to-teal-400/20 scale-105"
                    : "bg-stone-200/50"
                }`}
              />

              {/* Core central sphere */}
              <div
                className={`relative w-28 h-28 rounded-full shadow-lg flex items-center justify-center transition-all duration-300 ${
                  status === "speaking"
                    ? "bg-gradient-to-tr from-amber-500 via-orange-500 to-rose-500 text-white shadow-amber-300/60 scale-105"
                    : status === "listening"
                    ? isMicMuted
                      ? "bg-stone-400 text-white"
                      : "bg-gradient-to-tr from-emerald-600 to-teal-500 text-white shadow-emerald-200/80 scale-100"
                    : status === "connecting"
                    ? "bg-stone-700 text-stone-200 animate-pulse"
                    : "bg-stone-900 text-stone-100"
                }`}
              >
                {status === "speaking" ? (
                  <Volume2 className="w-10 h-10 animate-bounce" />
                ) : status === "listening" ? (
                  isMicMuted ? (
                    <MicOff className="w-10 h-10 text-stone-200" />
                  ) : (
                    <Mic className="w-10 h-10 text-white" />
                  )
                ) : (
                  <Radio className="w-10 h-10 text-amber-400" />
                )}
              </div>
            </div>

            {/* Live Audio Frequency Meter Bars */}
            <div className="flex items-center gap-1.5 h-6 my-2">
              {[0.2, 0.4, 0.8, 0.6, 1.0, 0.7, 0.9, 0.5, 0.3].map((factor, i) => {
                const activeLevel =
                  status === "speaking"
                    ? aiAudioLevel
                    : status === "listening" && !isMicMuted
                    ? userAudioLevel
                    : 0;
                const barHeight = Math.max(
                  4,
                  Math.min(24, Math.round(activeLevel * 24 * factor + 4))
                );

                return (
                  <div
                    key={i}
                    style={{ height: `${barHeight}px` }}
                    className={`w-1 rounded-full transition-all duration-75 ${
                      status === "speaking"
                        ? "bg-amber-500"
                        : status === "listening" && !isMicMuted
                        ? "bg-emerald-500"
                        : "bg-stone-300"
                    }`}
                  />
                );
              })}
            </div>

            {/* Status indicator tag */}
            <div className="flex items-center gap-2 mt-2">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  status === "speaking"
                    ? "bg-amber-500 animate-ping"
                    : status === "listening"
                    ? isMicMuted
                      ? "bg-stone-400"
                      : "bg-emerald-500 animate-pulse"
                    : status === "connecting"
                    ? "bg-yellow-400 animate-bounce"
                    : status === "interrupted"
                    ? "bg-rose-500"
                    : "bg-stone-400"
                }`}
              />
              <span className="text-xs font-bold text-stone-800 capitalize tracking-wide">
                {status === "speaking"
                  ? "Gemini Speaking..."
                  : status === "listening"
                  ? isMicMuted
                    ? "Microphone Muted"
                    : "Listening to your voice..."
                  : status === "connecting"
                  ? "Opening Live stream..."
                  : status === "interrupted"
                  ? "Speech interrupted"
                  : "Ready to connect"}
              </span>
            </div>

            {/* Quick Action Button */}
            <div className="flex items-center gap-3 mt-6 w-full max-w-xs">
              {status === "disconnected" ? (
                <button
                  type="button"
                  id="start-live-chat-btn"
                  onClick={startVoiceConversation}
                  className="flex-1 py-3 px-4 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-semibold text-xs tracking-wide shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 group cursor-pointer"
                >
                  <PhoneCall className="w-4 h-4 text-emerald-400 group-hover:scale-110 transition-transform" />
                  <span>Start Voice Conversation</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setIsMicMuted(!isMicMuted)}
                    className={`p-3 rounded-xl border text-xs font-medium flex items-center justify-center transition-all ${
                      isMicMuted
                        ? "bg-rose-50 border-rose-300 text-rose-700 hover:bg-rose-100"
                        : "bg-stone-100 border-stone-200 text-stone-700 hover:bg-stone-200"
                    }`}
                    title={isMicMuted ? "Unmute Mic" : "Mute Mic"}
                  >
                    {isMicMuted ? (
                      <MicOff className="w-4 h-4 text-rose-600" />
                    ) : (
                      <Mic className="w-4 h-4 text-emerald-600" />
                    )}
                  </button>

                  <button
                    type="button"
                    id="end-live-chat-btn"
                    onClick={disconnectSession}
                    className="flex-1 py-3 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs tracking-wide shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <PhoneOff className="w-4 h-4" />
                    <span>End Conversation</span>
                  </button>
                </>
              )}
            </div>

            <p className="text-[11px] text-stone-400 mt-4 max-w-xs leading-normal">
              Voice: <strong className="text-stone-700 font-semibold">{selectedVoice}</strong> (24kHz HD) • Bidirectional Audio (16kHz PCM)
            </p>
          </div>
        </div>

        {/* Right Column: Live Conversation Transcript & Interactive Chat */}
        <div className="lg:col-span-7 flex flex-col h-[520px] rounded-2xl bg-white border border-stone-200 shadow-sm overflow-hidden">
          {/* Header */}
          <div className="px-5 py-3.5 border-b border-stone-200 bg-stone-50/70 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-amber-600" />
              <h3 className="text-xs font-bold text-stone-800 uppercase tracking-wider">
                Live Conversation Log
              </h3>
            </div>
            <button
              type="button"
              onClick={() =>
                setMessages([
                  {
                    id: "initial",
                    sender: "gemini",
                    text: "Conversation transcript cleared. Feel free to speak or type!",
                    timestamp: Date.now(),
                  },
                ])
              }
              className="text-[11px] text-stone-500 hover:text-stone-800 font-medium flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Clear</span>
            </button>
          </div>

          {/* Transcript List */}
          <div
            ref={chatScrollRef}
            className="flex-1 overflow-y-auto p-4 sm:p-5 flex flex-col gap-3.5 bg-stone-50/30"
          >
            {messages.map((m) => {
              const isUser = m.sender === "user";
              return (
                <div
                  key={m.id}
                  className={`flex items-start gap-2.5 max-w-[85%] ${
                    isUser ? "self-end flex-row-reverse" : "self-start"
                  }`}
                >
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-xs font-bold ${
                      isUser
                        ? "bg-stone-900 text-white"
                        : "bg-amber-100 text-amber-900 border border-amber-300/70"
                    }`}
                  >
                    {isUser ? <User className="w-3.5 h-3.5" /> : <Bot className="w-3.5 h-3.5 text-amber-700" />}
                  </div>

                  <div
                    className={`px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed shadow-2xs ${
                      isUser
                        ? "bg-stone-900 text-stone-50 rounded-tr-xs font-normal"
                        : "bg-white border border-stone-200 text-stone-800 rounded-tl-xs"
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Bottom input area: type message to Gemini Live */}
          <form
            onSubmit={handleSendTextMessage}
            className="p-3 border-t border-stone-200 bg-white flex items-center gap-2"
          >
            <input
              type="text"
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder={
                status === "listening" || status === "speaking"
                  ? "Type a message or speak into your microphone..."
                  : "Start the conversation above to talk with Gemini Live..."
              }
              className="flex-1 text-xs px-3.5 py-2 rounded-xl border border-stone-200 bg-stone-50/70 text-stone-800 focus:outline-none focus:ring-1 focus:ring-stone-400 placeholder:text-stone-400"
            />
            <button
              type="submit"
              disabled={!textInput.trim()}
              className="p-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:opacity-40 text-white transition-all cursor-pointer shadow-xs"
              title="Send text to Gemini Live"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
