import React, { useEffect, useMemo, useRef, useState } from "react";
import { usePreferences } from "../context/PreferencesContext";

const normalizeSpeechText = (raw) => {
  if (!raw || typeof raw !== "string") return "";
  return raw
    .replace(/```[\s\S]*?```/g, " code block omitted ")
    .replace(/\\xrightarrow\[([^\]]*)\]\{([^}]*)\}/g, (_, below, above) => {
      const top = above.replace(/\\text\{([^}]*)\}/g, "$1").trim();
      const bot = below.replace(/\\text\{([^}]*)\}/g, "$1").trim();
      const label = [top, bot].filter(Boolean).join(" and ");
      return label ? ` yields with ${label} ` : " yields ";
    })
    .replace(/\\text\{([^}]*)\}/g, "$1")
    .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, " $1 divided by $2 ")
    .replace(/\\rightarrow|\\to/g, " yields ")
    .replace(/_\{([^}]*)\}/g, "$1")
    .replace(/_([0-9a-zA-Z])/g, "$1")
    .replace(/\$\$?([\s\S]*?)\$\$?/g, "$1")
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\|/g, ", ")
    .replace(/->|→/g, " implies ")
    .replace(/>=/g, " greater than or equal to ")
    .replace(/<=/g, " less than or equal to ")
    .replace(/!=/g, " not equal to ")
    .replace(/=/g, " equals ")
    .replace(/\+/g, " plus ")
    .replace(/%/g, " percent ")
    .replace(/[•▪◦\\]/g, "")
    .replace(/\n+/g, ". ")
    .replace(/\s+/g, " ")
    .trim();
};

const splitIntoChunks = (text) => {
  const clean = normalizeSpeechText(text);
  if (!clean) return [];
  const rawSentences = clean.split(/(?<=[.!?।])\s+/);
  return rawSentences.map((s) => s.trim()).filter((s) => s.length > 1);
};

function VoicePlayer({ text, label = "Listen", languageHint = "english", compact = false }) {
  const { preferences, updatePreference, availableVoices } = usePreferences();
  const [playbackState, setPlaybackState] = useState("idle"); // idle | loading | playing | paused | error
  const [currentChunkIndex, setCurrentChunkIndex] = useState(-1);
  const [errorMsg, setErrorMsg] = useState("");
  const [showControls, setShowControls] = useState(false);

  const cancelledRef = useRef(false);
  const chunks = useMemo(() => splitIntoChunks(text), [text]);

  const isSupported =
    typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;

  useEffect(() => {
    return () => {
      if (isSupported && playbackState !== "idle") {
        cancelledRef.current = true;
        window.speechSynthesis.cancel();
      }
    };
  }, [isSupported, playbackState]);

  const selectVoice = (chunkText) => {
    if (!availableVoices.length) return null;

    if (preferences.preferredVoiceURI) {
      const exact = availableVoices.find((v) => v.voiceURI === preferences.preferredVoiceURI);
      if (exact) return exact;
    }

    const hasDevanagari = /[\u0900-\u097F]/.test(chunkText);
    const desiredLang =
      preferences.voiceOutputLanguage !== "auto"
        ? preferences.voiceOutputLanguage
        : hasDevanagari || languageHint === "hindi"
        ? "hi"
        : "en";

    return (
      availableVoices.find((v) => v.lang.toLowerCase().startsWith(desiredLang)) ||
      availableVoices[0]
    );
  };

  const speakFromIndex = (index) => {
    if (!isSupported) {
      setPlaybackState("error");
      setErrorMsg("Text-to-Speech is not supported in this browser.");
      return;
    }

    if (index >= chunks.length) {
      setPlaybackState("idle");
      setCurrentChunkIndex(-1);
      return;
    }

    const chunk = chunks[index];
    const utterance = new SpeechSynthesisUtterance(chunk);
    const chosenVoice = selectVoice(chunk);
    if (chosenVoice) {
      utterance.voice = chosenVoice;
      utterance.lang = chosenVoice.lang;
    } else if (/[\u0900-\u097F]/.test(chunk) || languageHint === "hindi") {
      utterance.lang = "hi-IN";
    } else {
      utterance.lang = "en-IN";
    }

    utterance.rate = Number(preferences.voiceRate) || 1;

    utterance.onstart = () => {
      if (cancelledRef.current) return;
      setPlaybackState("playing");
      setCurrentChunkIndex(index);
    };

    utterance.onend = () => {
      if (cancelledRef.current) return;
      speakFromIndex(index + 1);
    };

    utterance.onerror = (event) => {
      if (cancelledRef.current || event.error === "canceled" || event.error === "interrupted") {
        return;
      }
      setPlaybackState("error");
      setErrorMsg(`Voice playback failed: ${event.error || "unavailable"}`);
    };

    window.speechSynthesis.speak(utterance);
  };

  const handlePlay = () => {
    setErrorMsg("");
    if (!isSupported) {
      setShowControls(true);
      setPlaybackState("error");
      setErrorMsg("Speech synthesis is not supported in this browser.");
      return;
    }
    if (chunks.length === 0) {
      setShowControls(true);
      setPlaybackState("error");
      setErrorMsg("No readable text found for this answer.");
      return;
    }

    setShowControls(true);
    setPlaybackState("loading");
    cancelledRef.current = true;
    window.speechSynthesis.cancel();

    setTimeout(() => {
      cancelledRef.current = false;
      speakFromIndex(0);
    }, 50);
  };

  const handlePause = () => {
    if (!isSupported) return;
    window.speechSynthesis.pause();
    setPlaybackState("paused");
  };

  const handleResume = () => {
    if (!isSupported) return;
    window.speechSynthesis.resume();
    setPlaybackState("playing");
  };

  const handleStop = () => {
    if (!isSupported) return;
    cancelledRef.current = true;
    window.speechSynthesis.cancel();
    setPlaybackState("idle");
    setCurrentChunkIndex(-1);
  };

  const progressPct =
    chunks.length > 0 && currentChunkIndex >= 0
      ? Math.round(((currentChunkIndex + 1) / chunks.length) * 100)
      : 0;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => (playbackState === "playing" ? handlePause() : playbackState === "paused" ? handleResume() : handlePlay())}
          className={`inline-flex items-center gap-1.5 rounded-lg font-medium transition cursor-pointer ${
            compact
              ? "px-2.5 py-1 text-xs bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-400/30 hover:bg-indigo-100 dark:hover:bg-indigo-500/30"
              : "px-3.5 py-2 text-xs bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-400/30 hover:bg-indigo-100 dark:hover:bg-indigo-500/30"
          }`}
        >
          <span>
            {playbackState === "playing"
              ? "⏸ Pause"
              : playbackState === "paused"
              ? "▶ Resume"
              : playbackState === "loading"
              ? "⏳ Loading Voice..."
              : `🔊 ${label}`}
          </span>
        </button>

        {showControls && (
          <>
            {playbackState === "playing" && (
              <button
                type="button"
                onClick={handleStop}
                className="px-2.5 py-1 rounded-lg text-xs font-medium bg-red-50 dark:bg-red-500/20 text-red-700 dark:text-red-200 border border-red-200 dark:border-red-400/30 cursor-pointer"
              >
                ⏹ Stop
              </button>
            )}
            {(playbackState === "playing" || playbackState === "paused" || currentChunkIndex >= 0) && (
              <button
                type="button"
                onClick={handlePlay}
                className="px-2.5 py-1 rounded-lg text-xs font-medium bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-white/15 cursor-pointer"
              >
                ↻ Replay
              </button>
            )}
            <select
              value={preferences.voiceRate}
              onChange={(e) => updatePreference("voiceRate", Number(e.target.value))}
              className="px-2 py-1 rounded-lg text-xs bg-white dark:bg-slate-800 border border-gray-200 dark:border-white/15 text-gray-800 dark:text-gray-100"
              title="Voice Speed"
            >
              <option value={0.75}>0.75x</option>
              <option value={1}>1.0x</option>
              <option value={1.25}>1.25x</option>
              <option value={1.5}>1.5x</option>
            </select>
            {availableVoices.length > 0 && (
              <select
                value={preferences.preferredVoiceURI}
                onChange={(e) => updatePreference("preferredVoiceURI", e.target.value)}
                className="max-w-[180px] px-2 py-1 rounded-lg text-xs bg-white dark:bg-slate-800 border border-gray-200 dark:border-white/15 text-gray-800 dark:text-gray-100"
                title="Select Preferred Voice"
              >
                <option value="">Auto Voice</option>
                {availableVoices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            )}
          </>
        )}
      </div>

      {showControls && (playbackState === "playing" || playbackState === "paused") && (
        <div className="rounded-xl bg-indigo-50/80 dark:bg-slate-800/80 border border-indigo-200 dark:border-indigo-400/20 p-3 space-y-2">
          <div className="flex items-center justify-between text-[11px] text-indigo-800 dark:text-indigo-200">
            <span>
              {playbackState === "paused" ? "Paused" : "Speaking"} ({currentChunkIndex + 1} / {chunks.length})
            </span>
            <span>{progressPct}%</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-indigo-200/70 dark:bg-white/10 overflow-hidden">
            <div
              className="h-full bg-indigo-600 dark:bg-indigo-400 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          {currentChunkIndex >= 0 && chunks[currentChunkIndex] && (
            <p className="text-xs leading-relaxed text-gray-800 dark:text-gray-100 bg-yellow-100/90 dark:bg-indigo-500/25 px-2.5 py-1.5 rounded-lg border border-yellow-300/70 dark:border-indigo-400/30">
              {chunks[currentChunkIndex]}
            </p>
          )}
        </div>
      )}

      {errorMsg && (
        <p className="text-xs text-red-600 dark:text-red-300 bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-400/30 rounded-lg px-3 py-1.5">
          {errorMsg}
        </p>
      )}
    </div>
  );
}

export default VoicePlayer;
