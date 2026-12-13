import React, { createContext, useContext, useEffect, useState } from "react";

const STORAGE_KEY = "examnotes_preferences_v1";

export const DEFAULT_PREFERENCES = {
  theme: "light",
  inputLanguage: "auto",
  outputLanguage: "english",
  defaultAnswerLanguage: "english",
  voiceInputLanguage: "auto",
  voiceOutputLanguage: "auto",
  voiceRate: 1,
  preferredVoiceURI: "",
};

const sanitizeLanguage = (val, allowAuto = true) => {
  if (["english", "hindi", "hinglish"].includes(val)) return val;
  if (allowAuto && val === "auto") return "auto";
  return "english";
};

const loadStoredPreferences = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw);
    const merged = {
      ...DEFAULT_PREFERENCES,
      ...(parsed && typeof parsed === "object" ? parsed : {}),
    };
    merged.inputLanguage = sanitizeLanguage(merged.inputLanguage, true);
    merged.outputLanguage = sanitizeLanguage(merged.outputLanguage, true);
    merged.defaultAnswerLanguage = sanitizeLanguage(merged.defaultAnswerLanguage, false);
    return merged;
  } catch {
    return DEFAULT_PREFERENCES;
  }
};

const PreferencesContext = createContext(null);

export function PreferencesProvider({ children }) {
  const [preferences, setPreferences] = useState(loadStoredPreferences);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [availableVoices, setAvailableVoices] = useState([]);

  useEffect(() => {
    const root = document.documentElement;
    if (preferences.theme === "dark") {
      root.classList.add("dark");
      root.setAttribute("data-theme", "dark");
    } else {
      root.classList.remove("dark");
      root.setAttribute("data-theme", "light");
    }
  }, [preferences.theme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
    } catch {
      // Ignore storage quota errors
    }
  }, [preferences]);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    const loadVoices = () => {
      const voices = window.speechSynthesis.getVoices() || [];
      setAvailableVoices(voices);
    };

    loadVoices();
    window.speechSynthesis.addEventListener?.("voiceschanged", loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.("voiceschanged", loadVoices);
    };
  }, []);

  const updatePreference = (key, value) => {
    setPreferences((prev) => ({ ...prev, [key]: value }));
  };

  const updatePreferences = (patch) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
  };

  const toggleTheme = () => {
    setPreferences((prev) => ({
      ...prev,
      theme: prev.theme === "dark" ? "light" : "dark",
    }));
  };

  const resetPreferences = () => {
    setPreferences(DEFAULT_PREFERENCES);
  };

  return (
    <PreferencesContext.Provider
      value={{
        preferences,
        updatePreference,
        updatePreferences,
        toggleTheme,
        resetPreferences,
        isSettingsOpen,
        setIsSettingsOpen,
        availableVoices,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error("usePreferences must be used within PreferencesProvider");
  }
  return ctx;
}
