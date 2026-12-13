import axios from "axios";
import React, { useEffect, useState } from "react";
import { serverUrl } from "../App";
import { AnimatePresence, motion } from "motion/react";
import { useNavigate } from "react-router-dom";
import { GiHamburgerMenu } from "react-icons/gi";
import FinalResult from "../components/FinalResult";
import { deleteNoteById } from "../services/api";
import { usePreferences } from "../context/PreferencesContext";

function History() {
  const [topics, setTopics] = useState([]);
  const navigate = useNavigate();
  const { preferences, toggleTheme, setIsSettingsOpen } = usePreferences();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [activeNoteId, setActiveNoteId] = useState(null);
  const [selectedNote, setSelectedNote] = useState(null);
  const [selectedTopic, setSelectedTopic] = useState("");
  const [loading, setLoading] = useState(false);
  const [listError, setListError] = useState("");

  useEffect(() => {
    const myNotes = async () => {
      try {
        const res = await axios.get(serverUrl + "/api/notes/getnotes", {
          withCredentials: true,
        });
        setTopics(Array.isArray(res.data) ? res.data : []);
      } catch (error) {
        setListError(error?.response?.data?.message || "Failed to load saved notes");
      }
    };
    myNotes();
  }, []);

  const openNotes = async (noteId) => {
    setLoading(true);
    setActiveNoteId(noteId);
    try {
      const res = await axios.get(serverUrl + `/api/notes/${noteId}`, {
        withCredentials: true,
      });
      setSelectedNote(res.data.content);
      setSelectedTopic(res.data.topic || "");
    } catch (error) {
      console.log(error);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteNote = async (e, noteId) => {
    e.stopPropagation();
    try {
      await deleteNoteById(noteId);
      setTopics((prev) => prev.filter((item) => item._id !== noteId));
      if (activeNoteId === noteId) {
        setActiveNoteId(null);
        setSelectedNote(null);
        setSelectedTopic("");
      }
    } catch (error) {
      console.log(error);
    }
  };

  useEffect(() => {
    if (window.innerWidth >= 1024) {
      setIsSidebarOpen(true);
    }
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-100 to-gray-200 dark:from-slate-950 dark:to-slate-900 px-6 py-8 transition-colors">
      <motion.header
        initial={{ opacity: 0, y: -15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="mb-10 rounded-2xl bg-black/80 dark:bg-slate-900/95 backdrop-blur-xl border border-white/10 px-8 py-6 items-start flex justify-between md:items-center gap-4 flex-wrap shadow-[0_20px_45px_rgba(0,0,0,0.6)]"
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
          {!isSidebarOpen && (
            <button
              onClick={() => setIsSidebarOpen(true)}
              className="lg:hidden text-white text-2xl cursor-pointer"
            >
              <GiHamburgerMenu />
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsSettingsOpen(true)}
            className="px-3.5 py-2 rounded-full text-xs sm:text-sm font-medium bg-white/10 border border-white/20 text-white hover:bg-white/20 transition cursor-pointer"
          >
            🌐 Language &amp; Voice
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            className="px-3.5 py-2 rounded-full text-xs sm:text-sm font-medium bg-white/10 border border-white/20 text-white hover:bg-white/20 transition cursor-pointer"
          >
            {preferences.theme === "dark" ? "☀️ Light" : "🌙 Dark"}
          </button>
          <button
            onClick={() => navigate("/notes")}
            className="px-4 py-2 rounded-full text-xs sm:text-sm font-medium bg-white/10 border border-white/20 text-white hover:bg-white/20 transition cursor-pointer"
          >
            ➕ New Notes
          </button>
        </div>
      </motion.header>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <AnimatePresence>
          {isSidebarOpen && (
            <motion.div
              initial={{ x: -320 }}
              animate={{ x: 0 }}
              exit={{ x: -320 }}
              transition={{ type: "spring", stiffness: 260, damping: 30 }}
              className="fixed lg:static top-0 left-0 z-50 lg:z-auto w-72 lg:w-auto h-full lg:h-[75vh] lg:rounded-3xl lg:col-span-1 bg-black/90 dark:bg-slate-900 backdrop-blur-xl border border-white/10 shadow-[0_20px_45px_rgba(0,0,0,0.6)] p-5 overflow-y-auto"
            >
              <button
                onClick={() => setIsSidebarOpen(false)}
                className="lg:hidden text-white mb-4 cursor-pointer"
              >
                ⬅️ back
              </button>

              <div className="mb-4 space-y-1">
                <button
                  onClick={() => navigate("/notes")}
                  className="w-full px-3 py-2 rounded-lg text-sm text-gray-200 bg-white/10 text-start hover:bg-white/20 cursor-pointer"
                >
                  ➕ New Notes
                </button>

                <hr className="border-white/10 mb-4" />

                <h2 className="mb-4 text-lg font-bold bg-gradient-to-r from-white via-gray-300 to-white bg-clip-text text-transparent">
                  📚 Your Notes
                </h2>

                {listError && <p className="text-xs text-red-400">{listError}</p>}

                {!listError && topics.length === 0 && (
                  <p className="text-sm text-gray-400">No notes created yet</p>
                )}

                <ul className="space-y-3">
                  {topics.map((t) => (
                    <li
                      key={t._id}
                      onClick={() => openNotes(t._id)}
                      className={`cursor-pointer rounded-xl p-3 border transition-all relative group ${
                        activeNoteId === t._id
                          ? "bg-indigo-500/30 border-indigo-400 shadow-[0_0_0_1px_rgba(99,102,241,0.6)]"
                          : "bg-white/5 border-white/10 hover:bg-white/10"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-white">{t.topic}</p>
                        <button
                          type="button"
                          title="Delete note"
                          onClick={(e) => handleDeleteNote(e, t._id)}
                          className="text-xs text-gray-400 hover:text-red-400 opacity-75 hover:opacity-100 cursor-pointer"
                        >
                          🗑️
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-2 mt-2 text-xs">
                        {t.classLevel && (
                          <span className="px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300">
                            {t.classLevel}
                          </span>
                        )}
                        {t.examType && (
                          <span className="px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300">
                            {t.examType}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-3 mt-2 text-xs text-gray-300">
                        {t.hasStudyMaterial && <span>📄 Syllabus/Material</span>}
                        {t.revisionMode && <span>⚡ Revision</span>}
                        {t.includeDiagram && <span>📊 Diagram</span>}
                        {t.includeChart && <span>📈 Chart</span>}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <motion.div
          initial={{ opacity: 0, y: -15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="lg:col-span-3 rounded-2xl bg-white dark:bg-slate-900 border border-gray-200 dark:border-white/10 shadow-[0_15px_40px_rgba(0,0,0,0.15)] p-6 min-h-[75vh]"
        >
          {loading && <p className="text-center text-gray-500 dark:text-gray-400">Loading notes…</p>}
          {!loading && !selectedNote && (
            <div className="h-full flex items-center justify-center text-gray-400 dark:text-gray-500">
              Select a topic from the Sidebar
            </div>
          )}

          {!loading && selectedNote && (
            <FinalResult result={selectedNote} topic={selectedTopic} />
          )}
        </motion.div>
      </div>
    </div>
  );
}

export default History;
