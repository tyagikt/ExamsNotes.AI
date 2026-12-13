import React, { useEffect } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import Home from "./pages/Home";
import Auth from "./pages/Auth";
import { getCurrentUser } from "./services/api";
import { useDispatch, useSelector } from "react-redux";
import History from "./pages/History";
import Notes from "./pages/Notes";
import LanguageSettingsModal from "./components/LanguageSettingsModal";

export const serverUrl =
  import.meta.env.VITE_SERVER_URL ??
  (import.meta.env.PROD ? "" : "http://localhost:8000");

function App() {
  const dispatch = useDispatch();

  useEffect(() => {
    getCurrentUser(dispatch);
  }, [dispatch]);

  const { userData, authChecked } = useSelector((state) => state.user);

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-slate-950 text-black dark:text-white">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 rounded-full border-4 border-black/20 dark:border-white/20 border-t-black dark:border-t-white animate-spin" />
          <p className="text-sm text-gray-500 dark:text-gray-400 font-medium">
            Loading ExamNotes AI...
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      <Routes>
        <Route path="/" element={userData ? <Home /> : <Navigate to="/auth" replace />} />
        <Route path="/auth" element={userData ? <Navigate to="/" replace /> : <Auth />} />
        <Route path="/history" element={userData ? <History /> : <Navigate to="/auth" replace />} />
        <Route path="/notes" element={userData ? <Notes /> : <Navigate to="/auth" replace />} />
        <Route path="*" element={<Navigate to={userData ? "/" : "/auth"} replace />} />
      </Routes>
      <LanguageSettingsModal />
    </>
  );
}

export default App;
