import React, { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import MermaidSetup from "./MermaidSetup";
import RechartSetUp from "./RechartSetUp";
import VoicePlayer from "./VoicePlayer";
import { downloadPdf, translateNotesContent } from "../services/api";

const ALL_MARKS = ["2", "3", "5", "10", "15"];

const TRANSLATION_OPTIONS = [
  { value: "english", label: "English" },
  { value: "hindi", label: "हिंदी (Hindi)" },
  { value: "hinglish", label: "Hinglish" },
];

const normalizeMathMarkdown = (text) => {
  if (typeof text !== "string") return "";
  return text
    .replace(/\r\n/g, "\n")
    .replace(/\\\[([\s\S]*?)\\\]/g, (_, inner) => `\n\n$$\n${inner.trim()}\n$$\n\n`)
    .replace(/\\\((.*?)\\\)/g, (_, inner) => `$${inner.trim()}$`)
    .replace(/\$\$([\s\S]*?)\$\$/g, (_, inner) => `\n\n$$\n${inner.trim()}\n$$\n\n`);
};

const markDownComponent = {
  h1: ({ children }) => (
    <h1 className="text-2xl font-bold text-indigo-700 dark:text-indigo-300 mt-6 mb-4 border-b border-gray-200 dark:border-white/10 pb-2">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="text-xl font-semibold text-indigo-600 dark:text-indigo-300 mt-5 mb-3">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mt-4 mb-2">
      {children}
    </h3>
  ),
  p: ({ children }) => (
    <p className="text-gray-700 dark:text-gray-200 leading-relaxed mb-3">{children}</p>
  ),
  ul: ({ children }) => (
    <ul className="list-disc ml-6 space-y-1.5 text-gray-700 dark:text-gray-200 mb-3">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="list-decimal ml-6 space-y-1.5 text-gray-700 dark:text-gray-200 mb-3">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="marker:text-indigo-500">{children}</li>,
  strong: ({ children }) => (
    <strong className="font-semibold text-gray-900 dark:text-white">{children}</strong>
  ),
  blockquote: ({ children }) => (
    <blockquote className="border-l-4 border-indigo-400 bg-indigo-50/70 dark:bg-indigo-500/15 px-4 py-2 rounded-r-lg text-sm text-indigo-900 dark:text-indigo-200 my-3">
      {children}
    </blockquote>
  ),
  table: ({ children }) => (
    <div className="overflow-x-auto my-4 rounded-xl border border-gray-200 dark:border-white/15">
      <table className="min-w-full text-sm text-left border-collapse">
        {children}
      </table>
    </div>
  ),
  thead: ({ children }) => (
    <thead className="bg-indigo-50 dark:bg-indigo-500/20 text-indigo-900 dark:text-indigo-100 font-semibold">
      {children}
    </thead>
  ),
  th: ({ children }) => (
    <th className="px-4 py-2.5 border-b border-gray-200 dark:border-white/15">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="px-4 py-2.5 border-b border-gray-100 dark:border-white/10 text-gray-700 dark:text-gray-200">
      {children}
    </td>
  ),
};

function RichMarkdown({ content }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm, remarkMath]}
      rehypePlugins={[rehypeKatex]}
      components={markDownComponent}
    >
      {normalizeMathMarkdown(content || "")}
    </ReactMarkdown>
  );
}

function FinalResult({ result, topic = "" }) {
  const [quickRevision, setQuickRevision] = useState(false);
  const [selectedMarkTab, setSelectedMarkTab] = useState("all");
  const [downloading, setDownloading] = useState(false);
  const [pdfError, setPdfError] = useState("");
  const [translating, setTranslating] = useState(false);
  const [translateError, setTranslateError] = useState("");
  const [activeLanguage, setActiveLanguage] = useState(
    ["english", "hindi", "hinglish"].includes(result?.language) ? result.language : "english"
  );
  const [translatedCache, setTranslatedCache] = useState({});

  useEffect(() => {
    const initialLang = ["english", "hindi", "hinglish"].includes(result?.language)
      ? result.language
      : "english";
    setActiveLanguage(initialLang);
    setTranslatedCache(result ? { [initialLang]: result } : {});
    setTranslateError("");
  }, [result]);

  const activeResult = translatedCache[activeLanguage] || result;

  if (
    !activeResult ||
    !activeResult.subTopics ||
    !activeResult.questions ||
    !activeResult.questions.short ||
    !activeResult.questions.long ||
    !activeResult.revisionPoints
  ) {
    return null;
  }

  const handleLanguageSwitch = async (targetLang) => {
    setTranslateError("");
    if (targetLang === activeLanguage) return;

    if (translatedCache[targetLang]) {
      setActiveLanguage(targetLang);
      return;
    }

    try {
      setTranslating(true);
      const res = await translateNotesContent({
        result,
        targetLanguage: targetLang,
        topic,
      });
      if (res?.translatedResult) {
        setTranslatedCache((prev) => ({
          ...prev,
          [targetLang]: res.translatedResult,
        }));
        setActiveLanguage(targetLang);
      }
    } catch (err) {
      setTranslateError(err.message || "Translation failed");
    } finally {
      setTranslating(false);
    }
  };

  const handleDownloadPdf = async () => {
    setPdfError("");
    try {
      setDownloading(true);
      await downloadPdf(activeResult, topic);
    } catch (err) {
      setPdfError(err.message || "PDF download failed");
    } finally {
      setDownloading(false);
    }
  };

  const marksAnswers = activeResult.marksAnswers || {};
  const availableMarkKeys = ALL_MARKS.filter(
    (m) => Array.isArray(marksAnswers[m]) && marksAnswers[m].length > 0
  );

  const visibleMarks =
    selectedMarkTab === "all"
      ? availableMarkKeys
      : availableMarkKeys.filter((m) => m === selectedMarkTab);

  const qb = activeResult.questionBank || {};
  const hasQuestionBank =
    (Array.isArray(qb.definitions) && qb.definitions.length > 0) ||
    (Array.isArray(qb.shortNotes) && qb.shortNotes.length > 0) ||
    (Array.isArray(qb.differences) && qb.differences.length > 0) ||
    (Array.isArray(qb.conceptual) && qb.conceptual.length > 0);

  return (
    <div className="mt-4 p-3 space-y-10 bg-white dark:bg-slate-900 text-gray-900 dark:text-gray-100 transition-colors">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <h2 className="text-3xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 dark:from-indigo-400 dark:to-purple-400 bg-clip-text text-transparent">
          📘 {topic ? topic : "Generated Exam Notes"}
        </h2>

        <div className="flex gap-3 flex-wrap">
          <button
            onClick={() => setQuickRevision(!quickRevision)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
              quickRevision
                ? "bg-green-600 text-white"
                : "bg-green-100 dark:bg-green-500/20 text-green-700 dark:text-green-200 hover:bg-green-200 dark:hover:bg-green-500/30"
            }`}
          >
            {quickRevision ? "Exit Revision Mode" : "Quick Revision (5 min)"}
          </button>
          <button
            onClick={handleDownloadPdf}
            disabled={downloading}
            className="px-4 py-2 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
          >
            {downloading ? "Preparing PDF..." : "⬇️ Download PDF"}
          </button>
        </div>
      </div>

      {/* Instant Answer Language Switcher */}
      <div className="rounded-xl bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 p-4 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-gray-600 dark:text-gray-300">
            🌐 Answer Language:
          </span>
          {TRANSLATION_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              disabled={translating}
              onClick={() => handleLanguageSwitch(opt.value)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer disabled:opacity-50 ${
                activeLanguage === opt.value
                  ? "bg-indigo-600 text-white border-indigo-600"
                  : "bg-white dark:bg-slate-800 text-gray-700 dark:text-gray-200 border-gray-200 dark:border-white/15 hover:bg-gray-100 dark:hover:bg-slate-700"
              }`}
            >
              {opt.label}
            </button>
          ))}
          {translating && (
            <span className="text-xs text-indigo-600 dark:text-indigo-300 font-medium">
              Translating complete answer...
            </span>
          )}
        </div>

        {translateError && (
          <p className="text-xs text-red-600 dark:text-red-300">{translateError}</p>
        )}
      </div>

      {pdfError && (
        <p className="text-sm text-red-600 dark:text-red-300 bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-400/30 rounded-lg px-4 py-2">
          {pdfError}
        </p>
      )}

      {!quickRevision && (
        <section>
          <SectionHeader icon="⭐" title="Syllabus Sub Topics (Priority-Wise)" color="indigo" />
          {Object.entries(activeResult.subTopics).map(([star, topics]) => (
            <div key={star} className="mb-3">
              <p className="font-medium text-indigo-600 dark:text-indigo-300 mb-1">
                {star} Priority
              </p>
              <ul className="list-disc ml-6 text-gray-700 dark:text-gray-200">
                {(Array.isArray(topics) ? topics : []).map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}

      {!quickRevision && (
        <section className="space-y-3">
          <SectionHeader icon="📝" title="Complete Exam Notes" color="purple" />

          <VoicePlayer
            text={activeResult.notes}
            label="Listen to Complete Notes"
            languageHint={activeLanguage === "hindi" ? "hindi" : "english"}
          />

          <div className="bg-white dark:bg-slate-800/60 border border-gray-200 dark:border-white/10 rounded-xl p-6 overflow-x-auto">
            <RichMarkdown content={activeResult.notes || ""} />
          </div>
        </section>
      )}

      {!quickRevision && availableMarkKeys.length > 0 && (
        <section>
          <SectionHeader icon="🎯" title="Marks-Wise Exam Answers" color="blue" />

          <div className="flex flex-wrap gap-2 mb-5">
            <button
              type="button"
              onClick={() => setSelectedMarkTab("all")}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                selectedMarkTab === "all"
                  ? "bg-indigo-600 text-white border-indigo-600"
                  : "bg-gray-50 dark:bg-slate-800 text-gray-700 dark:text-gray-200 border-gray-200 dark:border-white/15 hover:bg-gray-100 dark:hover:bg-slate-700"
              }`}
            >
              All Marks
            </button>
            {availableMarkKeys.map((mark) => (
              <button
                key={mark}
                type="button"
                onClick={() => setSelectedMarkTab(mark)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                  selectedMarkTab === mark
                    ? "bg-indigo-600 text-white border-indigo-600"
                    : "bg-gray-50 dark:bg-slate-800 text-gray-700 dark:text-gray-200 border-gray-200 dark:border-white/15 hover:bg-gray-100 dark:hover:bg-slate-700"
                }`}
              >
                {mark} Marks ({marksAnswers[mark].length})
              </button>
            ))}
          </div>

          <div className="space-y-6">
            {visibleMarks.map((mark) => (
              <div key={mark} className="space-y-4">
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 rounded-full bg-indigo-600 text-white text-xs font-bold">
                    {mark} Marks Format
                  </span>
                </div>

                {marksAnswers[mark].map((qa, idx) => (
                  <div
                    key={`${mark}-${idx}`}
                    className="rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50/60 dark:bg-white/5 p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h4 className="font-semibold text-gray-900 dark:text-white text-base">
                        Q{idx + 1}. {qa.question}
                      </h4>
                      <VoicePlayer
                        compact
                        text={`${qa.question}. ${qa.answer}`}
                        label="Listen"
                        languageHint={activeLanguage === "hindi" ? "hindi" : "english"}
                      />
                    </div>

                    <div className="bg-white dark:bg-slate-800/70 rounded-lg border border-gray-100 dark:border-white/10 p-4 overflow-x-auto">
                      <RichMarkdown content={qa.answer || ""} />
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </section>
      )}

      {!quickRevision && hasQuestionBank && (
        <section className="space-y-6">
          <SectionHeader icon="📚" title="Exam Question Bank" color="green" />

          {Array.isArray(qb.definitions) && qb.definitions.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-semibold text-gray-800 dark:text-gray-100">
                Definition-Based Questions
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {qb.definitions.map((d, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/5 p-4 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-indigo-700 dark:text-indigo-300 text-sm">
                        {d.term}
                      </p>
                      <VoicePlayer
                        compact
                        text={`${d.term}. ${d.definition}`}
                        label="Listen"
                        languageHint={activeLanguage === "hindi" ? "hindi" : "english"}
                      />
                    </div>
                    <div className="text-sm text-gray-700 dark:text-gray-200">
                      <RichMarkdown content={d.definition || ""} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {Array.isArray(qb.shortNotes) && qb.shortNotes.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-semibold text-gray-800 dark:text-gray-100">Short Notes</h3>
              <div className="space-y-3">
                {qb.shortNotes.map((s, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-slate-800/60 p-4 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-gray-900 dark:text-white">{s.title}</p>
                      <VoicePlayer
                        compact
                        text={`${s.title}. ${s.content}`}
                        label="Listen"
                        languageHint={activeLanguage === "hindi" ? "hindi" : "english"}
                      />
                    </div>
                    <RichMarkdown content={s.content || ""} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {Array.isArray(qb.differences) && qb.differences.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-semibold text-gray-800 dark:text-gray-100">
                Difference-Between Tables
              </h3>
              {qb.differences.map((diff, i) => (
                <div
                  key={i}
                  className="rounded-xl border border-gray-200 dark:border-white/15 overflow-hidden"
                >
                  <p className="px-4 py-2.5 bg-indigo-50 dark:bg-indigo-500/20 font-semibold text-sm text-indigo-900 dark:text-indigo-100 border-b border-gray-200 dark:border-white/15">
                    {diff.title}
                  </p>
                  <div className="overflow-x-auto">
                    <table className="min-w-full text-sm text-left border-collapse">
                      <thead className="bg-gray-50 dark:bg-slate-800 text-gray-800 dark:text-gray-100 font-semibold">
                        <tr>
                          {(diff.columns || []).map((col, cIdx) => (
                            <th
                              key={cIdx}
                              className="px-4 py-2 border-b border-gray-200 dark:border-white/15"
                            >
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {(diff.rows || []).map((row, rIdx) => (
                          <tr
                            key={rIdx}
                            className="border-b border-gray-100 dark:border-white/10 last:border-b-0"
                          >
                            {(Array.isArray(row) ? row : []).map((cell, cellIdx) => (
                              <td
                                key={cellIdx}
                                className="px-4 py-2 text-gray-700 dark:text-gray-200"
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          )}

          {Array.isArray(qb.conceptual) && qb.conceptual.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-semibold text-gray-800 dark:text-gray-100">
                Conceptual Questions
              </h3>
              {qb.conceptual.map((c, i) => (
                <div
                  key={i}
                  className="rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50/70 dark:bg-white/5 p-4 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-gray-900 dark:text-white text-sm">
                      Q{i + 1}. {c.question}
                    </p>
                    <VoicePlayer
                      compact
                      text={`${c.question}. ${c.answer}`}
                      label="Listen"
                      languageHint={activeLanguage === "hindi" ? "hindi" : "english"}
                    />
                  </div>
                  <RichMarkdown content={c.answer || ""} />
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {quickRevision && (
        <section className="rounded-xl bg-gradient-to-r from-green-100 to-green-50 dark:from-green-950/60 dark:to-emerald-950/40 border border-green-200 dark:border-green-500/30 p-6 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h3 className="font-bold text-green-700 dark:text-green-300 text-lg">
              ⚡ Exam Quick Revision Points
            </h3>
            <VoicePlayer
              compact
              text={activeResult.revisionPoints.join(". ")}
              label="Listen Revision"
              languageHint={activeLanguage === "hindi" ? "hindi" : "english"}
            />
          </div>
          <ul className="list-disc ml-6 space-y-1 text-gray-800 dark:text-gray-100">
            {activeResult.revisionPoints.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
        </section>
      )}

      {activeResult.diagram?.data && (
        <section>
          <SectionHeader icon="📊" title="Diagram & Flowchart" color="cyan" />
          <MermaidSetup diagram={activeResult.diagram?.data} />
          {activeResult.diagram?.explanation && (
            <div className="mt-3 rounded-xl bg-cyan-50/70 dark:bg-cyan-500/15 border border-cyan-200 dark:border-cyan-400/30 p-4 text-sm text-cyan-950 dark:text-cyan-100 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <strong>Diagram Explanation:</strong>
                <VoicePlayer
                  compact
                  text={activeResult.diagram.explanation}
                  label="Listen"
                  languageHint={activeLanguage === "hindi" ? "hindi" : "english"}
                />
              </div>
              <p>{activeResult.diagram.explanation}</p>
            </div>
          )}
        </section>
      )}

      {activeResult.charts?.length > 0 && (
        <section>
          <SectionHeader icon="📈" title="Visual Charts" color="indigo" />
          <RechartSetUp charts={activeResult.charts} />
        </section>
      )}

      {activeResult.charts && activeResult.charts.length === 0 && (
        <p className="text-sm text-gray-400 italic">
          📉 Charts are not relevant for this topic.
        </p>
      )}

      <section>
        <SectionHeader icon="❓" title="Important Exam Questions" color="rose" />

        <p className="font-medium">Short Questions:</p>
        <ul className="list-disc ml-6 text-gray-700 dark:text-gray-200">
          {activeResult.questions.short.map((q, i) => (
            <li key={i}>{q}</li>
          ))}
        </ul>

        <p className="font-medium mt-4">Long Questions:</p>
        <ul className="list-disc ml-6 text-gray-700 dark:text-gray-200">
          {activeResult.questions.long.map((q, i) => (
            <li key={i}>{q}</li>
          ))}
        </ul>

        {activeResult.questions.diagram && (
          <>
            <p className="font-medium mt-4">Diagram Question:</p>
            <ul className="list-disc ml-6 text-gray-700 dark:text-gray-200">
              <li>{activeResult.questions.diagram}</li>
            </ul>
          </>
        )}
      </section>
    </div>
  );
}

function SectionHeader({ icon, title, color }) {
  const colors = {
    indigo: "from-indigo-100 to-indigo-50 text-indigo-700 dark:from-indigo-500/20 dark:to-indigo-500/10 dark:text-indigo-200",
    purple: "from-purple-100 to-purple-50 text-purple-700 dark:from-purple-500/20 dark:to-purple-500/10 dark:text-purple-200",
    blue: "from-blue-100 to-blue-50 text-blue-700 dark:from-blue-500/20 dark:to-blue-500/10 dark:text-blue-200",
    green: "from-green-100 to-green-50 text-green-700 dark:from-green-500/20 dark:to-green-500/10 dark:text-green-200",
    cyan: "from-cyan-100 to-cyan-50 text-cyan-700 dark:from-cyan-500/20 dark:to-cyan-500/10 dark:text-cyan-200",
    rose: "from-rose-100 to-rose-50 text-rose-700 dark:from-rose-500/20 dark:to-rose-500/10 dark:text-rose-200",
  };
  return (
    <div
      className={`mb-4 px-4 py-2 rounded-lg bg-gradient-to-r ${colors[color]} font-semibold flex items-center gap-2`}
    >
      <span>{icon}</span>
      <span>{title}</span>
    </div>
  );
}

export default FinalResult;
