import React, { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { generateNotes, translateQuestion } from "../services/api";
import { usePreferences } from "../context/PreferencesContext";
import VoiceInputControls from "./VoiceInputControls";

const ALL_MARKS = ["2", "3", "5", "10", "15"];

const LANGUAGE_MODES = [
  { value: "english", label: "English" },
  { value: "hindi", label: "हिंदी (Hindi)" },
  { value: "hinglish", label: "Hinglish" },
  { value: "auto", label: "Auto Detect" },
];

function TopicForm({ setResult, setLoading, loading, setError, setGeneratedTopic }) {
  const { preferences, updatePreference, setIsSettingsOpen } = usePreferences();
  const [topic, setTopic] = useState("");
  const [classLevel, setClassLevel] = useState("");
  const [examType, setExamType] = useState("");
  const [studyMaterial, setStudyMaterial] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [marksFormats, setMarksFormats] = useState(ALL_MARKS);
  const [language, setLanguage] = useState(
    preferences.outputLanguage || preferences.defaultAnswerLanguage || "english"
  );
  const [revisionMode, setRevisionMode] = useState(false);
  const [includeDiagram, setIncludeDiagram] = useState(false);
  const [includeChart, setIncludeChart] = useState(false);
  const [translatingInput, setTranslatingInput] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressText, setProgressText] = useState("");
  const fileInputRef = useRef(null);

  useEffect(() => {
    setLanguage(preferences.outputLanguage || preferences.defaultAnswerLanguage || "english");
  }, [preferences.outputLanguage, preferences.defaultAnswerLanguage]);

  const toggleMark = (mark) => {
    setMarksFormats((prev) => {
      if (prev.includes(mark)) {
        return prev.length > 1 ? prev.filter((m) => m !== mark) : prev;
      }
      return ALL_MARKS.filter((m) => prev.includes(m) || m === mark);
    });
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
    }
  };

  const clearFile = () => {
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleTranslateInput = async (targetLang) => {
    if (!topic.trim()) return;
    setError("");
    try {
      setTranslatingInput(true);
      const res = await translateQuestion({
        text: topic.trim(),
        targetLanguage: targetLang,
        sourceLanguage: preferences.inputLanguage || "auto",
      });
      if (res?.translatedText) {
        setTopic(res.translatedText);
      }
    } catch (err) {
      setError(err.message || "Question translation failed");
    } finally {
      setTranslatingInput(false);
    }
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    if (loading) return;

    if (!topic.trim() && !studyMaterial.trim() && !selectedFile) {
      setError("Please enter a topic, speak your question, paste your syllabus/notes, or upload a PDF/TXT file.");
      return;
    }

    const submittedTopic = topic.trim();
    setError("");
    setProgress(0);
    setProgressText("Analyzing syllabus & material…");
    setLoading(true);
    setResult(null);

    try {
      const result = await generateNotes({
        topic: submittedTopic,
        classLevel,
        examType,
        studyMaterial,
        file: selectedFile,
        marksFormats,
        language,
        revisionMode,
        includeDiagram,
        includeChart,
      });

      setResult(result.data);
      if (setGeneratedTopic) {
        setGeneratedTopic(result.topic || submittedTopic);
      }
      setLoading(false);
      setClassLevel("");
      setTopic("");
      setExamType("");
      setStudyMaterial("");
      clearFile();
      setIncludeChart(false);
      setRevisionMode(false);
      setIncludeDiagram(false);
    } catch (error) {
      setError(error.message || "Failed to fetch notes from server");
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!loading) return;
    let value = 0;

    const interval = setInterval(() => {
      value += Math.random() * 9;

      if (value >= 95) {
        value = 95;
        setProgressText("Compiling marks-wise answers & question bank…");
        clearInterval(interval);
      } else if (value > 70) {
        setProgressText("Structuring detailed exam answers…");
      } else if (value > 40) {
        setProgressText("Covering topics & key concepts…");
      } else {
        setProgressText("Analyzing topic & material…");
      }

      setProgress(Math.floor(value));
    }, 550);

    return () => clearInterval(interval);
  }, [loading]);

  return (
    <motion.form
      onSubmit={handleSubmit}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl bg-gradient-to-br from-black/90 via-black/80 to-black/90 dark:from-slate-900 dark:via-slate-900/95 dark:to-slate-950 backdrop-blur-2xl border border-white/10 shadow-[0_25px_60px_rgba(0,0,0,0.6)] p-6 md:p-8 space-y-5 text-white"
    >
      {/* Question / Topic Row with Microphone */}
      <div className="space-y-2">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-start">
          <input
            type="text"
            className="flex-1 p-3 rounded-xl bg-white/10 backdrop-blur-lg border border-white/20 placeholder-gray-400 text-white focus:outline-none focus:ring-2 focus:ring-white/30"
            placeholder="Ask a question or enter Subject / Topic (English, हिंदी, or Hinglish)..."
            onChange={(e) => setTopic(e.target.value)}
            value={topic}
          />
          <VoiceInputControls
            targetLabel="Question / Topic"
            onApplyText={(spoken) =>
              setTopic((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken))
            }
          />
        </div>

        {/* Instant Question Translation */}
        {topic.trim() && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-gray-300">
            <span>Translate question:</span>
            {["english", "hindi", "hinglish"].map((tLang) => (
              <button
                key={tLang}
                type="button"
                disabled={translatingInput}
                onClick={() => handleTranslateInput(tLang)}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-medium transition cursor-pointer disabled:opacity-50"
              >
                {tLang === "english" ? "To English" : tLang === "hindi" ? "To हिंदी" : "To Hinglish"}
              </button>
            ))}
            {translatingInput && <span className="text-indigo-300">Translating...</span>}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <input
          type="text"
          className="w-full p-3 rounded-xl bg-white/10 backdrop-blur-lg border border-white/20 placeholder-gray-400 text-white focus:outline-none focus:ring-2 focus:ring-white/30"
          placeholder="Class / Course Level (e.g. Class 10, Class 12, B.Tech, Competitive)"
          onChange={(e) => setClassLevel(e.target.value)}
          value={classLevel}
        />
        <input
          type="text"
          className="w-full p-3 rounded-xl bg-white/10 backdrop-blur-lg border border-white/20 placeholder-gray-400 text-white focus:outline-none focus:ring-2 focus:ring-white/30"
          placeholder="Exam / Purpose (e.g. CBSE, ICSE, JEE, NEET, College)"
          onChange={(e) => setExamType(e.target.value)}
          value={examType}
        />
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="block text-xs font-medium text-gray-300">
            Syllabus, Study Material, or Existing Notes (Optional)
          </label>
          <VoiceInputControls
            targetLabel="Study Notes"
            onApplyText={(spoken) =>
              setStudyMaterial((prev) => (prev.trim() ? `${prev.trim()}\n${spoken}` : spoken))
            }
          />
        </div>
        <textarea
          rows={4}
          value={studyMaterial}
          onChange={(e) => setStudyMaterial(e.target.value)}
          placeholder="Paste your chapter syllabus, textbook notes, or study material here..."
          className="w-full p-3.5 rounded-xl bg-white/10 backdrop-blur-lg border border-white/20 placeholder-gray-400 text-white text-sm focus:outline-none focus:ring-2 focus:ring-white/30 resize-y"
        />
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl bg-white/5 border border-white/15 p-4">
        <div>
          <p className="text-sm font-medium text-white">
            Upload Syllabus / Study Material (PDF, TXT, MD)
          </p>
          <p className="text-xs text-gray-400 mt-0.5">
            {selectedFile
              ? `Selected: ${selectedFile.name} (${(selectedFile.size / 1024).toFixed(1)} KB)`
              : "Max 10 MB — text is extracted automatically"}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.txt,.md,.markdown,.csv"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2 rounded-lg bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-semibold text-white transition cursor-pointer"
          >
            {selectedFile ? "Change File" : "📄 Upload PDF / Text"}
          </button>
          {selectedFile && (
            <button
              type="button"
              onClick={clearFile}
              className="px-3 py-2 rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-400/30 text-xs font-semibold text-red-200 transition cursor-pointer"
            >
              Remove
            </button>
          )}
        </div>
      </div>

      {/* Response Language Mode */}
      <div className="space-y-2">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <p className="text-xs font-medium text-gray-300">Answer Language Mode</p>
          <button
            type="button"
            onClick={() => setIsSettingsOpen(true)}
            className="text-xs text-indigo-300 hover:text-indigo-200 underline cursor-pointer"
          >
            ⚙️ Voice &amp; Language Preferences
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {LANGUAGE_MODES.map((opt) => {
            const active = language === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  setLanguage(opt.value);
                  updatePreference("outputLanguage", opt.value);
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                  active
                    ? "bg-indigo-500 text-white border-indigo-400 shadow"
                    : "bg-white/10 text-gray-300 border-white/20 hover:bg-white/20"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <p className="text-xs font-medium text-gray-300 mb-2">
          Answer Formats by Marks
        </p>
        <div className="flex flex-wrap gap-2">
          {ALL_MARKS.map((mark) => {
            const active = marksFormats.includes(mark);
            return (
              <button
                key={mark}
                type="button"
                onClick={() => toggleMark(mark)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                  active
                    ? "bg-white text-black border-white"
                    : "bg-white/10 text-gray-300 border-white/20 hover:bg-white/20"
                }`}
              >
                {mark} Marks
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-6 pt-1">
        <Toggle
          label="Exam Revision Mode"
          checked={revisionMode}
          onChange={() => setRevisionMode(!revisionMode)}
        />
        <Toggle
          label="Include Diagram"
          checked={includeDiagram}
          onChange={() => setIncludeDiagram(!includeDiagram)}
        />
        <Toggle
          label="Include Charts"
          checked={includeChart}
          onChange={() => setIncludeChart(!includeChart)}
        />
      </div>

      <motion.button
        type="submit"
        whileHover={!loading ? { scale: 1.02 } : {}}
        whileTap={!loading ? { scale: 0.95 } : {}}
        disabled={loading}
        className={`w-full mt-2 py-3 rounded-xl font-semibold flex items-center justify-center gap-3 transition cursor-pointer ${
          loading
            ? "bg-gray-300 text-gray-600 cursor-not-allowed"
            : "bg-gradient-to-br from-white to-gray-200 text-black shadow-[0_15px_35px_rgba(0,0,0,0.4)]"
        }`}
      >
        {loading ? "Generating Exam Notes..." : "Generate Exam Notes"}
      </motion.button>

      {loading && (
        <div className="mt-4 space-y-2">
          <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
              transition={{ ease: "easeOut", duration: 0.4 }}
              className="h-full bg-gradient-to-r from-green-400 via-emerald-400 to-green-500"
            />
          </div>

          <div className="flex justify-between text-xs text-gray-300">
            <span>{progressText}</span>
            <span>{progress}%</span>
          </div>
          <p className="text-xs text-gray-400 text-center">
            Please don’t close or refresh the page while notes are generating.
          </p>
        </div>
      )}
    </motion.form>
  );
}

function Toggle({ label, checked, onChange }) {
  return (
    <div className="flex items-center gap-4 cursor-pointer select-none" onClick={onChange}>
      <motion.div
        animate={{
          backgroundColor: checked
            ? "rgba(34,197,94,0.35)"
            : "rgba(255,255,255,0.15)",
        }}
        transition={{ duration: 0.25 }}
        className="relative w-12 h-6 rounded-full border border-white/20 backdrop-blur-lg"
      >
        <motion.div
          layout
          transition={{ type: "spring", stiffness: 500, damping: 30 }}
          className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-[0_5px_15px_rgba(0,0,0,0.5)]"
          style={{
            left: checked ? "1.6rem" : "0.25rem",
          }}
        />
      </motion.div>

      <span
        className={`text-sm transition-colors ${
          checked ? "text-green-300" : "text-gray-300"
        }`}
      >
        {label}
      </span>
    </div>
  );
}

export default TopicForm;
