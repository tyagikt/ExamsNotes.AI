import React from "react";
import Navbar from "../components/Navbar";
import { motion } from "motion/react";
import img from "../assets/img1.png";
import Footer from "../components/Footer";
import { useNavigate } from "react-router-dom";

function Home() {
  const navigate = useNavigate();
  return (
    <div className="min-h-screen overflow-hidden bg-white dark:bg-slate-950 text-black dark:text-gray-100 transition-colors">
      <Navbar />
      {/* top */}
      <section className="max-w-7xl mx-auto px-8 pt-24 md:pt-32 grid grid-cols-1 lg:grid-cols-2 gap-16 md:gap-20 items-center">
        <div>
          <motion.div
            initial={{ opacity: 0, x: -60 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.7 }}
            whileHover={{ rotateX: 6, rotateY: -6 }}
            className="transform-gpu"
            style={{ transformStyle: "preserve-3d" }}
          >
            <motion.h1
              className="text-5xl lg:text-6xl font-extrabold leading-tight bg-gradient-to-br from-black/90 via-black/60 to-black/90 dark:from-white dark:via-gray-300 dark:to-white bg-clip-text text-transparent"
              whileHover={{ y: -4 }}
              style={{
                transform: "translateZ(40px)",
                textShadow: "0 18px 40px rgba(0,0,0,0.2)",
              }}
            >
              Create Smart <br /> AI Notes in Seconds
            </motion.h1>

            <motion.p
              whileHover={{ y: -2 }}
              className="mt-6 max-w-xl text-lg text-gray-600 dark:text-gray-300"
              style={{
                transform: "translateZ(40px)",
              }}
            >
              Generate clear study notes, 2–15 mark exam answers, and question banks for
              school, board exams, competitive tests, and college — in English, Hindi, or
              Hinglish with voice playback and printable PDFs.
            </motion.p>
          </motion.div>

          <motion.button
            onClick={() => navigate("/notes")}
            whileHover={{ scale: 1.07 }}
            whileTap={{ scale: 0.97 }}
            className="mt-10 px-10 py-3 rounded-xl flex items-center gap-3 bg-gradient-to-br from-black/90 via-black/80 to-black/90 dark:from-indigo-600 dark:to-purple-600 border border-white/10 text-white font-semibold text-lg shadow-[0_25px_60px_rgba(0,0,0,0.45)] cursor-pointer"
          >
            Get Started
          </motion.button>
        </div>

        <motion.div
          initial={{ opacity: 0, x: 60 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.7 }}
          whileHover={{
            y: -12,
            rotateX: 8,
            rotateY: -8,
            scale: 1.05,
          }}
          className="transform-gpu"
          style={{ transformStyle: "preserve-3d" }}
        >
          <div className="overflow-hidden rounded-2xl">
            <img src={img} alt="ExamNotes AI preview" style={{ transform: "translateZ(35px)" }} />
          </div>
        </motion.div>
      </section>

      {/* bottom */}
      <section className="max-w-6xl mx-auto px-8 py-24 md:py-32 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-8">
        <Feature icon="📘" title="Exam & Study Notes" des="For school, board, competitive & college exams with 2–15 mark answers." />
        <Feature icon="🌐" title="English, Hindi & Hinglish" des="Generate and instantly translate notes across English, Hindi & Hinglish." />
        <Feature icon="🎤" title="Voice Input & Speech" des="Speak questions and listen to complete answers with live highlighting." />
        <Feature icon="⬇️" title="PDF & Visuals" des="Flowcharts, visual charts, and printable PDF exports." />
      </section>
      <Footer />
    </div>
  );
}

function Feature({ icon, title, des }) {
  return (
    <motion.div
      whileHover={{ y: -12, rotateX: 8, rotateY: -8, scale: 1.05 }}
      transition={{ type: "spring", stiffness: 200, damping: 18 }}
      className="relative rounded-2xl p-6 bg-gradient-to-br from-black/90 via-black/80 to-black/90 dark:from-slate-900 dark:via-slate-900/95 dark:to-slate-950 backdrop-blur-2xl border border-white/10 shadow-[0_30px_80px_rgba(0,0,0,0.5)] text-white"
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

export default Home;
