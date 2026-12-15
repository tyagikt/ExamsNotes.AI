import React, { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import logo from "../assets/logo.png";
import { useDispatch, useSelector } from "react-redux";
import axios from "axios";
import { serverUrl } from "../App";
import { setUserData } from "../redux/userSlice";
import { useNavigate } from "react-router-dom";
import { usePreferences } from "../context/PreferencesContext";

function Navbar() {
  const { userData } = useSelector((state) => state.user);
  const { preferences, toggleTheme, setIsSettingsOpen } = usePreferences();
  const initial = (userData?.name || userData?.email || "U").slice(0, 1).toUpperCase();
  const [showProfile, setShowProfile] = useState(false);
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const handleSignOut = async () => {
    try {
      await axios.get(serverUrl + "/api/auth/logout", { withCredentials: true });
    } catch (error) {
      console.log(error);
    } finally {
      dispatch(setUserData(null));
      navigate("/auth");
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: -15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
      className="relative z-20 mx-6 mt-6 rounded-2xl bg-gradient-to-br from-black/90 via-black/80 to-black/90 dark:from-slate-900/95 dark:via-slate-900/90 dark:to-slate-950/95 backdrop-blur-2xl border border-white/10 shadow-[0_22px_55px_rgba(0,0,0,0.75)] flex items-center justify-between px-6 md:px-8 py-4"
    >
      <div onClick={() => navigate("/")} className="flex items-center gap-3 cursor-pointer">
        <img src={logo} alt="examnotes" className="w-9 h-9" />
        <span className="text-lg hidden md:block font-semibold text-white">
          ExamNotes <span className="text-gray-400">AI</span>
        </span>
      </div>

      <div className="flex items-center gap-2.5 md:gap-4 relative">
        <button
          onClick={() => navigate("/notes")}
          className="hidden sm:inline-flex px-3.5 py-2 rounded-full bg-white/10 border border-white/15 text-white text-sm hover:bg-white/20 transition cursor-pointer"
        >
          Generate Notes
        </button>
        {userData && (
          <button
            onClick={() => navigate("/history")}
            className="hidden sm:inline-flex px-3.5 py-2 rounded-full bg-white/10 border border-white/15 text-white text-sm hover:bg-white/20 transition cursor-pointer"
          >
            History
          </button>
        )}

        <button
          type="button"
          onClick={() => setIsSettingsOpen(true)}
          title="Language & Voice Settings"
          className="px-3 py-2 rounded-full bg-white/10 border border-white/15 text-white text-xs sm:text-sm hover:bg-white/20 transition cursor-pointer"
        >
          🌐 <span className="hidden md:inline">Language &amp; Voice</span>
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          title={preferences.theme === "dark" ? "Switch to Light Theme" : "Switch to Dark Theme"}
          className="px-3 py-2 rounded-full bg-white/10 border border-white/15 text-white text-xs sm:text-sm hover:bg-white/20 transition cursor-pointer"
        >
          {preferences.theme === "dark" ? "☀️" : "🌙"}
        </button>

        {userData ? (
          <div className="relative">
            <motion.div
              onClick={() => setShowProfile(!showProfile)}
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.97 }}
              className="flex items-center justify-center w-10 h-10 rounded-full bg-white/10 border border-white/20 text-white text-sm shadow-md cursor-pointer"
            >
              <span className="text-lg font-semibold">{initial}</span>
            </motion.div>

            <AnimatePresence>
              {showProfile && (
                <motion.div
                  initial={{ opacity: 0, y: -10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 10, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.95 }}
                  transition={{ duration: 0.2 }}
                  className="absolute right-0 mt-4 w-56 rounded-2xl bg-black/90 dark:bg-slate-900 backdrop-blur-xl border border-white/15 shadow-[0_25px_60px_rgba(0,0,0,0.7)] p-3 text-white"
                >
                  <div className="px-4 py-2 mb-1">
                    <p className="text-sm font-semibold truncate">{userData?.name}</p>
                    <p className="text-xs text-gray-400 truncate">{userData?.email}</p>
                  </div>
                  <div className="h-px bg-white/10 mx-2 my-1" />
                  <MenuItem
                    text="Generate Notes"
                    onClick={() => {
                      setShowProfile(false);
                      navigate("/notes");
                    }}
                  />
                  <MenuItem
                    text="History"
                    onClick={() => {
                      setShowProfile(false);
                      navigate("/history");
                    }}
                  />
                  <MenuItem
                    text="Language & Voice Settings"
                    onClick={() => {
                      setShowProfile(false);
                      setIsSettingsOpen(true);
                    }}
                  />
                  <div className="h-px bg-white/10 mx-2 my-1" />
                  <MenuItem text="Sign Out" red onClick={handleSignOut} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => navigate("/auth")}
            className="px-4 py-2 rounded-full bg-white text-black font-semibold text-xs sm:text-sm hover:bg-gray-200 transition cursor-pointer"
          >
            Sign In
          </button>
        )}
      </div>
    </motion.div>
  );
}

function MenuItem({ onClick, text, red }) {
  return (
    <div
      onClick={onClick}
      className={`w-full text-left px-4 py-2.5 text-sm transition-colors rounded-lg cursor-pointer ${
        red ? "text-red-400 hover:bg-red-500/10" : "text-gray-200 hover:bg-white/10"
      }`}
    >
      {text}
    </div>
  );
}

export default Navbar;
