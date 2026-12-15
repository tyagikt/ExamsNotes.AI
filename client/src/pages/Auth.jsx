import React, { useState } from "react";
import { motion } from "motion/react";
import { FcGoogle } from "react-icons/fc";
import { useNavigate } from "react-router-dom";
import { signInWithPopup } from "firebase/auth";
import { auth, isFirebaseConfigured, provider } from "../utils/firebase";
import axios from "axios";
import { serverUrl } from "../App";
import { useDispatch } from "react-redux";
import { setUserData } from "../redux/userSlice";
import { usePreferences } from "../context/PreferencesContext";

function Auth() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { preferences, toggleTheme, setIsSettingsOpen } = usePreferences();
  const [mode, setMode] = useState("login"); // "login" | "register"
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleGoogleAuth = async () => {
    setError("");
    if (!isFirebaseConfigured || !auth || !provider) {
      setError(
        "Google Sign-In requires a valid VITE_FIREBASE_APIKEY in client/.env. Use Email Sign-In or Quick Demo below."
      );
      return;
    }

    try {
      setLoading(true);
      const response = await signInWithPopup(auth, provider);
      const User = response.user;
      const result = await axios.post(
        serverUrl + "/api/auth/google",
        { name: User.displayName, email: User.email },
        { withCredentials: true }
      );
      dispatch(setUserData(result.data));
    } catch (err) {
      setError(err?.response?.data?.message || err.message || "Google sign-in failed");
    } finally {
      setLoading(false);
    }
  };

  const handleEmailAuth = async (e) => {
    e.preventDefault();
    setError("");
    try {
      setLoading(true);
      const endpoint = mode === "register" ? "/api/auth/register" : "/api/auth/login";
      const payload =
        mode === "register" ? { name, email, password } : { email, password };
      const result = await axios.post(serverUrl + endpoint, payload, {
        withCredentials: true,
      });
      dispatch(setUserData(result.data));
    } catch (err) {
      setError(err?.response?.data?.message || err.message || "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setError("");
    try {
      setLoading(true);
      const result = await axios.post(
        serverUrl + "/api/auth/demo",
        {},
        { withCredentials: true }
      );
      dispatch(setUserData(result.data));
    } catch (err) {
      setError(err?.response?.data?.message || err.message || "Demo sign-in failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen overflow-hidden bg-white dark:bg-slate-950 text-black dark:text-gray-100 px-8 pb-12 transition-colors">
      <motion.header
        initial={{ opacity: 0, y: -15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8 }}
        className="max-w-7xl mx-auto mt-8 rounded-2xl bg-black/80 dark:bg-slate-900/90 backdrop-blur-xl border border-white/10 px-8 py-6 shadow-[0_20px_45px_rgba(0,0,0,0.6)] flex items-center justify-between gap-4 flex-wrap"
      >
        <div onClick={() => navigate("/")} className="cursor-pointer">
          <h1 className="text-2xl font-bold bg-linear-to-r from-white via-gray-300 to-white bg-clip-text text-transparent">
            ExamNotes AI
          </h1>
          <p className="text-sm text-gray-300 mt-1">
            AI-powered exam-oriented notes &amp; revision
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => navigate("/")}
            className="px-3.5 py-2 rounded-full bg-white/10 border border-white/15 text-white text-xs font-medium hover:bg-white/20 transition cursor-pointer"
          >
            ← Home
          </button>
          <button
            type="button"
            onClick={() => setIsSettingsOpen(true)}
            className="px-3.5 py-2 rounded-full bg-white/10 border border-white/15 text-white text-xs font-medium hover:bg-white/20 transition cursor-pointer"
          >
            🌐 Language &amp; Voice
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            className="px-3.5 py-2 rounded-full bg-white/10 border border-white/15 text-white text-xs font-medium hover:bg-white/20 transition cursor-pointer"
          >
            {preferences.theme === "dark" ? "☀️ Light" : "🌙 Dark"}
          </button>
        </div>
      </motion.header>

      <main className="max-w-7xl mx-auto py-10 grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
        {/* LEFT CONTENT */}
        <motion.div
          initial={{ opacity: 0, x: -60 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.7 }}
        >
          <h1 className="text-5xl lg:text-6xl font-extrabold leading-tight bg-gradient-to-br from-black/90 via-black/60 to-black/90 dark:from-white dark:via-gray-300 dark:to-white bg-clip-text text-transparent">
            Unlock Smart <br /> AI Notes
          </h1>

          {/* Email / Password Card */}
          <div className="mt-8 max-w-md rounded-2xl bg-black/90 dark:bg-slate-900 border border-white/10 p-6 text-white shadow-[0_25px_60px_rgba(0,0,0,0.35)]">
            <div className="flex gap-2 mb-5 bg-white/10 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError("");
                }}
                className={`flex-1 py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
                  mode === "login"
                    ? "bg-white text-black"
                    : "text-gray-300 hover:text-white"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setError("");
                }}
                className={`flex-1 py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
                  mode === "register"
                    ? "bg-white text-black"
                    : "text-gray-300 hover:text-white"
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleEmailAuth} className="space-y-3">
              {mode === "register" && (
                <input
                  type="text"
                  placeholder="Full Name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/15 text-white placeholder-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-white/30"
                />
              )}
              <input
                type="email"
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/15 text-white placeholder-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-white/30"
              />
              <input
                type="password"
                placeholder="Password (min 6 characters)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/15 text-white placeholder-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-white/30"
              />

              {error && (
                <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-white text-black font-semibold text-sm hover:bg-gray-200 transition disabled:opacity-60 cursor-pointer"
              >
                {loading
                  ? "Please wait..."
                  : mode === "register"
                  ? "Create Account"
                  : "Sign In"}
              </button>
            </form>

            <div className="my-4 flex items-center gap-3">
              <div className="h-px flex-1 bg-white/15" />
              <span className="text-xs text-gray-400">OR</span>
              <div className="h-px flex-1 bg-white/15" />
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleDemoLogin}
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm transition disabled:opacity-60 cursor-pointer"
              >
                ⚡ Try Instant Demo Account
              </button>

              <button
                type="button"
                onClick={handleGoogleAuth}
                disabled={loading}
                className="w-full py-2.5 rounded-xl flex items-center justify-center gap-2.5 bg-white/10 hover:bg-white/15 border border-white/15 text-white font-medium text-sm transition disabled:opacity-60 cursor-pointer"
              >
                <FcGoogle size={20} />
                Continue with Google
              </button>
            </div>
          </div>

          <p className="mt-6 max-w-xl text-base text-gray-600 dark:text-gray-300">
            Create unlimited study and exam notes for school, boards, competitive tests, and
            college in English, Hindi, or Hinglish — with voice input, audio playback, and PDF downloads.
          </p>
          <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
            For all students &amp; learners • English, Hindi &amp; Hinglish • Instant PDF download
          </p>
        </motion.div>

        {/* RIGHT CONTENT */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
          <Feature
            icon="📘"
            title="All-Level Exam Notes"
            des="School, board, competitive & college notes with 2–15 mark answers."
          />
          <Feature
            icon="🌐"
            title="English, Hindi & Hinglish"
            des="Generate and translate notes across English, Hindi & Hinglish."
          />
          <Feature
            icon="🎤"
            title="Voice Input & Playback"
            des="Speak questions and listen to complete answers hands-free."
          />
          <Feature
            icon="⬇️"
            title="Free PDF Download"
            des="Download clean, printable PDFs and visual flowcharts."
          />
        </div>
      </main>
    </div>
  );
}

function Feature({ icon, title, des }) {
  return (
    <motion.div
      whileHover={{ y: -12, rotateX: 8, rotateY: -8, scale: 1.05 }}
      transition={{ type: "spring", stiffness: 200, damping: 18 }}
      className="relative rounded-2xl p-6 bg-gradient-to-br from-black/90 via-black/80 to-black/90 dark:from-slate-900 dark:to-slate-950 backdrop-blur-2xl border border-white/10 shadow-[0_30px_80px_rgba(0,0,0,0.6)] text-white"
      style={{ transformStyle: "preserve-3d" }}
    >
      <div className="relative z-10" style={{ transform: "translateZ(30px)" }}>
        <div className="text-4xl mb-3">{icon}</div>
        <h3 className="text-lg font-semibold mb-2">{title}</h3>
        <p className="text-gray-300 text-sm leading-relaxed">{des}</p>
      </div>
    </motion.div>
  );
}

export default Auth;
