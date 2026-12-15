import React, { useState } from "react";
import { motion } from "motion/react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import TopicForm from "../components/TopicForm";
import Sidebar from "../components/Sidebar";
import FinalResult from "../components/FinalResult";
import { usePreferences } from "../context/PreferencesContext";

function Notes() {
  const navigate = useNavigate();
  const { userData } = useSelector((state) => state.user);
  const { preferences, toggleTheme, setIsSettingsOpen } = usePreferences();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [generatedTopic, setGeneratedTopic] = useState("");
  const [error, setError] = useState("");

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-100 to-gray-200 dark:from-slate-950 dark:to-slate-900 px-6 py-8 transition-colors">
      <motion.header
        initial={{ opacity: 0, y: -15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="mb-10 rounded-2xl bg-black/80 dark:bg-slate-900/95 backdrop-blur-xl border border-white/10 px-8 py-6 shadow-[0_20px_45px_rgba(0,0,0,0.6)] items-start flex md:items-center justify-between gap-4 flex-col md:flex-row"
      >
        <div onClick={() => navigate("/")} className="cursor-pointer">
          <h1 className="text-2xl font-bold bg-linear-to-r from-white via-gray-300 to-white bg-clip-text text-transparent">
            ExamNotes AI
          </h1>
          <p className="text-sm text-gray-300 mt-1">
            AI-powered exam-oriented notes &amp; revision
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={() => setIsSettingsOpen(true)}
            className="px-4 py-2.5 rounded-full text-xs sm:text-sm font-medium bg-white/10 border border-white/20 text-white hover:bg-white/20 transition cursor-pointer"
          >
            🌐 Language &amp; Voice
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            className="px-3.5 py-2.5 rounded-full text-xs sm:text-sm font-medium bg-white/10 border border-white/20 text-white hover:bg-white/20 transition cursor-pointer"
          >
            {preferences.theme === "dark" ? "☀️ Light" : "🌙 Dark"}
          </button>
          {userData ? (
            <button
              onClick={() => navigate("/history")}
              className="px-4 py-2.5 rounded-full text-xs sm:text-sm font-medium bg-white/10 border border-white/20 text-white hover:bg-white/20 transition flex items-center gap-2 cursor-pointer"
            >
              📚 Your Notes
            </button>
          ) : (
            <button
              onClick={() => navigate("/auth")}
              className="px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold bg-white text-black hover:bg-gray-200 transition cursor-pointer"
            >
              Sign In
            </button>
          )}
        </div>
      </motion.header>

      <motion.div className="mb-12">
        <TopicForm
          loading={loading}
          setResult={setResult}
          setLoading={setLoading}
          setError={setError}
          setGeneratedTopic={setGeneratedTopic}
        />
      </motion.div>

      {loading && (
        <motion.div
          animate={{ opacity: [0.4, 1, 0.4] }}
          transition={{ repeat: Infinity, duration: 1.2 }}
          className="text-center text-black dark:text-white font-medium mb-6"
        >
          Generating exam-focused notes…
        </motion.div>
      )}

      {error && (
        <div className="mb-6 max-w-2xl mx-auto rounded-xl bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-400/30 px-5 py-4 text-center">
          <p className="text-red-700 dark:text-red-300 font-medium text-sm">{error}</p>
        </div>
      )}

      {!result && (
        <motion.div
          whileHover={{ scale: 1.02 }}
          className="h-64 rounded-2xl flex flex-col items-center justify-center bg-white/60 dark:bg-slate-900/60 backdrop-blur-lg border border-dashed border-gray-300 dark:border-white/15 text-gray-500 dark:text-gray-400 shadow-inner"
        >
          <span className="text-4xl mb-3">📘</span>
          <p className="text-sm">Generated notes will appear here</p>
        </motion.div>
      )}

      {result && (
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="flex flex-col lg:grid lg:grid-cols-4 gap-6"
        >
          <div className="lg:col-span-1">
            <Sidebar result={result} />
          </div>

          <div className="lg:col-span-3 rounded-2xl bg-white dark:bg-slate-900 border border-gray-200 dark:border-white/10 shadow-[0_15px_40px_rgba(0,0,0,0.15)] p-6">
            {result.isDemo && (
              <div className="mb-4 rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-400/30 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
                <strong>Local Demo Mode:</strong> These structured notes were generated locally.
                Add a valid <code className="font-mono">GEMINI_API_KEY</code> in{" "}
                <code className="font-mono">server/.env</code> for live Gemini AI generation.
              </div>
            )}
            <FinalResult result={result} topic={generatedTopic} />
          </div>
        </motion.div>
      )}
    </div>
  );
}

export default Notes;
