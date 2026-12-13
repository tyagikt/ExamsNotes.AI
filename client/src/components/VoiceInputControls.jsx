import React, { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { usePreferences } from "../context/PreferencesContext";

const detectSpokenScript = (text) => {
  if (!text) return "English";
  if (/[\u0900-\u097F]/.test(text)) return "हिंदी (Hindi)";
  if (/\b(kya|hai|hain|kaise|samjhao|batao|aur|mein|ke|ka|ki)\b/i.test(text)) {
    return "Hinglish";
  }
  return "English";
};

function VoiceInputControls({ onApplyText, targetLabel = "Topic / Question" }) {
  const { preferences, updatePreference } = usePreferences();
  const [isOpen, setIsOpen] = useState(false);
  const [status, setStatus] = useState("idle"); // idle | requesting | listening | stopped | error
  const [transcript, setTranscript] = useState("");
  const [interimText, setInterimText] = useState("");
  const [detectedLang, setDetectedLang] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const recognitionRef = useRef(null);
  const cancelledRef = useRef(false);

  const SpeechRecognition =
    typeof window !== "undefined"
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;

  const stopRecognitionInstance = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      recognitionRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopRecognitionInstance();
    };
  }, []);

  const getRecognitionLang = () => {
    const choice = preferences.voiceInputLanguage;
    if (choice && choice !== "auto") return choice;
    if (preferences.inputLanguage === "hindi") return "hi-IN";
    return "en-IN";
  };

  const handleStart = async () => {
    setErrorMsg("");
    cancelledRef.current = false;
    setIsOpen(true);

    if (!SpeechRecognition) {
      setStatus("error");
      setErrorMsg(
        "Speech recognition is not supported in this browser. Try Chrome or Edge, or type your question."
      );
      return;
    }

    try {
      setStatus("requesting");
      if (navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((t) => t.stop());
      }
    } catch {
      setStatus("error");
      setErrorMsg(
        "Microphone permission was denied. Please allow microphone access in your browser settings and retry."
      );
      return;
    }

    stopRecognitionInstance();
    const recognition = new SpeechRecognition();
    recognition.lang = getRecognitionLang();
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      let finalChunk = "";
      let interimChunk = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0]?.transcript || "";
        if (event.results[i].isFinal) {
          finalChunk += piece + " ";
        } else {
          interimChunk += piece;
        }
      }

      if (finalChunk) {
        setTranscript((prev) => {
          const next = `${prev} ${finalChunk}`.replace(/\s+/g, " ").trim();
          setDetectedLang(detectSpokenScript(next));
          return next;
        });
      }
      setInterimText(interimChunk);
      if (interimChunk) {
        setDetectedLang(detectSpokenScript(interimChunk));
      }
    };

    recognition.onerror = (event) => {
      if (cancelledRef.current) return;
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setErrorMsg("Microphone permission denied.");
      } else if (event.error === "no-speech") {
        setErrorMsg("No speech detected. Click Retry and speak clearly into your microphone.");
      } else {
        setErrorMsg(`Voice input error: ${event.error}`);
      }
      setStatus("error");
    };

    recognition.onend = () => {
      if (!cancelledRef.current) {
        setInterimText("");
        setStatus((prev) => (prev === "error" ? "error" : "stopped"));
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setStatus("listening");
    } catch (err) {
      setStatus("error");
      setErrorMsg(err.message || "Could not start speech recognition.");
    }
  };

  const handleStop = () => {
    stopRecognitionInstance();
    setInterimText("");
    setStatus("stopped");
  };

  const handleCancel = () => {
    cancelledRef.current = true;
    stopRecognitionInstance();
    setTranscript("");
    setInterimText("");
    setDetectedLang("");
    setErrorMsg("");
    setStatus("idle");
    setIsOpen(false);
  };

  const handleRetry = () => {
    setTranscript("");
    setInterimText("");
    setDetectedLang("");
    setErrorMsg("");
    handleStart();
  };

  const handleApply = () => {
    const finalOutput = `${transcript} ${interimText}`.replace(/\s+/g, " ").trim();
    if (finalOutput && onApplyText) {
      onApplyText(finalOutput);
    }
    stopRecognitionInstance();
    setStatus("idle");
    setInterimText("");
    setIsOpen(false);
  };

  const livePreview = `${transcript}${interimText ? ` ${interimText}` : ""}`.trim();

  return (
    <div className="inline-flex flex-col items-end">
      <button
        type="button"
        onClick={() => (status === "listening" ? handleStop() : handleStart())}
        title={`Speak ${targetLabel}`}
        className={`relative flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
          status === "listening"
            ? "bg-red-500 text-white border-red-400 shadow-[0_0_20px_rgba(239,68,68,0.5)]"
            : "bg-white/15 hover:bg-white/25 text-white border-white/20"
        }`}
      >
        {status === "listening" && (
          <motion.span
            animate={{ scale: [1, 1.5, 1], opacity: [0.8, 0.2, 0.8] }}
            transition={{ repeat: Infinity, duration: 1.2 }}
            className="w-2.5 h-2.5 rounded-full bg-white"
          />
        )}
        <span>{status === "listening" ? "Listening…" : "🎤 Speak"}</span>
      </button>

      {isOpen && (
        <div className="mt-3 w-full sm:w-[440px] rounded-2xl bg-slate-900 border border-white/20 p-4 shadow-2xl text-white space-y-3 z-30">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {status === "listening" ? (
                <motion.span
                  animate={{ scale: [1, 1.25, 1] }}
                  transition={{ repeat: Infinity, duration: 0.9 }}
                  className="inline-block w-3 h-3 rounded-full bg-red-500"
                />
              ) : (
                <span className="inline-block w-3 h-3 rounded-full bg-gray-400" />
              )}
              <span className="text-xs font-semibold">
                {status === "requesting"
                  ? "Requesting microphone permission..."
                  : status === "listening"
                  ? "Listening — speak in English, Hindi, or Hinglish"
                  : status === "error"
                  ? "Voice Input Issue"
                  : "Transcription Ready (Editable)"}
              </span>
            </div>

            <select
              value={preferences.voiceInputLanguage}
              onChange={(e) => updatePreference("voiceInputLanguage", e.target.value)}
              className="px-2 py-1 rounded-lg bg-white/10 border border-white/15 text-[11px] text-white"
              title="Voice Input Language"
            >
              <option value="auto" className="text-black">Auto (EN/HI)</option>
              <option value="en-IN" className="text-black">English / Hinglish</option>
              <option value="hi-IN" className="text-black">हिंदी (Hindi)</option>
              <option value="en-US" className="text-black">English (US)</option>
            </select>
          </div>

          {detectedLang && (
            <p className="text-[11px] text-indigo-300">
              Detected language: <strong>{detectedLang}</strong>
            </p>
          )}

          {errorMsg && (
            <p className="text-xs text-red-300 bg-red-500/15 border border-red-400/30 rounded-lg px-3 py-2">
              {errorMsg}
            </p>
          )}

          <div>
            <label className="block text-[11px] text-gray-300 mb-1">
              Live Transcription (you can edit before inserting):
            </label>
            <textarea
              rows={3}
              value={status === "listening" ? livePreview : transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder="Your spoken question will appear here..."
              className="w-full p-2.5 rounded-xl bg-white/10 border border-white/20 text-xs text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              {status !== "listening" ? (
                <button
                  type="button"
                  onClick={handleStart}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold cursor-pointer"
                >
                  ▶ Start
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStop}
                  className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-xs font-semibold cursor-pointer"
                >
                  ⏹ Stop
                </button>
              )}
              <button
                type="button"
                onClick={handleRetry}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium cursor-pointer"
              >
                ↻ Retry
              </button>
              <button
                type="button"
                onClick={handleCancel}
                className="px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-200 text-xs font-medium cursor-pointer"
              >
                ✕ Cancel
              </button>
            </div>

            <button
              type="button"
              disabled={!livePreview}
              onClick={handleApply}
              className="px-3.5 py-1.5 rounded-lg bg-white text-black hover:bg-gray-200 text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              ✓ Use Text
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default VoiceInputControls;
