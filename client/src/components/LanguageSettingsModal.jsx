import React from "react";
import { AnimatePresence, motion } from "motion/react";
import { usePreferences } from "../context/PreferencesContext";

const LANGUAGE_OPTIONS = [
  { value: "english", label: "English" },
  { value: "hindi", label: "हिंदी (Hindi)" },
  { value: "hinglish", label: "Hinglish" },
  { value: "auto", label: "Auto Detect" },
];

const INPUT_LANGUAGE_OPTIONS = [
  { value: "auto", label: "Auto Detect" },
  { value: "english", label: "English" },
  { value: "hindi", label: "हिंदी (Hindi)" },
  { value: "hinglish", label: "Hinglish" },
];

const VOICE_INPUT_OPTIONS = [
  { value: "auto", label: "Auto (English / Hindi)" },
  { value: "en-IN", label: "English (India - Hinglish friendly)" },
  { value: "en-US", label: "English (US)" },
  { value: "hi-IN", label: "हिंदी (Hindi - India)" },
];

function LanguageSettingsModal() {
  const {
    preferences,
    updatePreference,
    toggleTheme,
    resetPreferences,
    isSettingsOpen,
    setIsSettingsOpen,
    availableVoices,
  } = usePreferences();

  return (
    <AnimatePresence>
      {isSettingsOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setIsSettingsOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 text-gray-900 dark:text-gray-100 border border-gray-200 dark:border-white/15 shadow-2xl p-6 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-gray-200 dark:border-white/10 pb-3">
              <div>
                <h2 className="text-lg font-bold">🌐 Language, Voice &amp; Theme Settings</h2>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Your preferences are automatically saved across sessions.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsSettingsOpen(false)}
                className="px-2.5 py-1 rounded-lg text-sm bg-gray-100 dark:bg-white/10 hover:bg-gray-200 dark:hover:bg-white/20 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Theme */}
            <div className="flex items-center justify-between rounded-xl bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 p-4">
              <div>
                <p className="text-sm font-semibold">Appearance Theme</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Switch between comfortable Light and Dark reading modes
                </p>
              </div>
              <button
                type="button"
                onClick={toggleTheme}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-black text-white dark:bg-white dark:text-black cursor-pointer"
              >
                {preferences.theme === "dark" ? "☀️ Switch to Light" : "🌙 Switch to Dark"}
              </button>
            </div>

            {/* Language Preferences */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <SelectField
                label="Preferred Input Language"
                value={preferences.inputLanguage}
                onChange={(v) => updatePreference("inputLanguage", v)}
                options={INPUT_LANGUAGE_OPTIONS}
              />
              <SelectField
                label="Preferred Output Language"
                value={preferences.outputLanguage}
                onChange={(v) => updatePreference("outputLanguage", v)}
                options={LANGUAGE_OPTIONS}
              />
              <SelectField
                label="Default Answer Language"
                value={preferences.defaultAnswerLanguage}
                onChange={(v) => updatePreference("defaultAnswerLanguage", v)}
                options={LANGUAGE_OPTIONS.filter((o) => o.value !== "auto")}
              />
              <SelectField
                label="Voice Input Language (STT)"
                value={preferences.voiceInputLanguage}
                onChange={(v) => updatePreference("voiceInputLanguage", v)}
                options={VOICE_INPUT_OPTIONS}
              />
              <div className="sm:col-span-2">
                <SelectField
                  label="Voice Output Language (TTS)"
                  value={preferences.voiceOutputLanguage}
                  onChange={(v) => updatePreference("voiceOutputLanguage", v)}
                  options={[
                    { value: "auto", label: "Match Answer Language" },
                    { value: "en", label: "English Voice" },
                    { value: "hi", label: "हिंदी (Hindi Voice)" },
                  ]}
                />
              </div>
            </div>

            {/* Voice Selection & Speed */}
            <div className="space-y-3 rounded-xl bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 p-4">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-200">
                  Voice Playback Speed: {preferences.voiceRate}x
                </label>
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  0.75x – 1.5x
                </span>
              </div>
              <input
                type="range"
                min="0.75"
                max="1.5"
                step="0.05"
                value={preferences.voiceRate}
                onChange={(e) => updatePreference("voiceRate", Number(e.target.value))}
                className="w-full accent-indigo-600 cursor-pointer"
              />

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
                  Preferred System Voice
                </label>
                <select
                  value={preferences.preferredVoiceURI}
                  onChange={(e) => updatePreference("preferredVoiceURI", e.target.value)}
                  className="w-full px-3 py-2 rounded-lg text-xs bg-white dark:bg-slate-800 border border-gray-300 dark:border-white/15 text-gray-900 dark:text-gray-100"
                >
                  <option value="">Auto Select Best English / Hindi Voice</option>
                  {availableVoices.map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={resetPreferences}
                className="px-3.5 py-2 rounded-lg text-xs font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/10 cursor-pointer"
              >
                Reset Defaults
              </button>
              <button
                type="button"
                onClick={() => setIsSettingsOpen(false)}
                className="px-5 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
              >
                Save &amp; Close
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function SelectField({ label, value, onChange, options }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
        {label}
      </label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3 py-2 rounded-lg text-xs bg-white dark:bg-slate-800 border border-gray-300 dark:border-white/15 text-gray-900 dark:text-gray-100"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export default LanguageSettingsModal;
