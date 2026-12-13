import React from "react";

const ALL_MARKS = ["2", "3", "5", "10", "15"];

function Sidebar({ result }) {
  if (
    !result ||
    !result.subTopics ||
    !result.questions ||
    !result.questions.short ||
    !result.questions.long
  ) {
    return null;
  }

  const marksAnswers = result.marksAnswers || {};
  const markCounts = ALL_MARKS.filter(
    (m) => Array.isArray(marksAnswers[m]) && marksAnswers[m].length > 0
  );

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-white/10 shadow-sm p-5 space-y-6 text-gray-900 dark:text-gray-100">
      <div className="flex items-center gap-2">
        <span className="text-xl">📌</span>
        <h3 className="text-lg font-semibold text-indigo-600 dark:text-indigo-300">
          Quick Exam View
        </h3>
      </div>

      {markCounts.length > 0 && (
        <section className="rounded-lg bg-indigo-50/70 dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-400/25 p-3">
          <p className="text-sm font-semibold text-indigo-800 dark:text-indigo-200 mb-2">
            🎯 Marks-Wise Answers
          </p>
          <div className="flex flex-wrap gap-1.5">
            {markCounts.map((m) => (
              <span
                key={m}
                className="px-2.5 py-1 rounded-full bg-white dark:bg-slate-800 border border-indigo-200 dark:border-indigo-400/30 text-xs font-semibold text-indigo-700 dark:text-indigo-200"
              >
                {m}M ({marksAnswers[m].length})
              </span>
            ))}
          </div>
        </section>
      )}

      <section>
        <p className="text-sm font-semibold text-gray-700 dark:text-gray-200 mb-3">
          ⭐ Sub Topics (Priority Wise)
        </p>
        {Object.entries(result.subTopics).map(([star, topics]) => (
          <div
            key={star}
            className="mb-3 rounded-lg bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 p-3"
          >
            <p className="text-sm font-semibold text-yellow-600 dark:text-yellow-400 mb-1">
              {star} Priority
            </p>
            <ul className="list-disc ml-4 text-sm text-gray-700 dark:text-gray-200 space-y-1">
              {(Array.isArray(topics) ? topics : []).map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <section className="rounded-lg bg-yellow-50 dark:bg-yellow-500/10 border border-yellow-200 dark:border-yellow-400/20 p-3">
        <p className="text-sm font-semibold text-gray-700 dark:text-gray-200 mb-1">
          🔥 Exam Importance
        </p>
        <span className="text-yellow-700 dark:text-yellow-300 font-bold text-sm">
          {result.importance}
        </span>

        <p className="text-sm mt-3 font-semibold text-gray-700 dark:text-gray-200 mb-3">
          ❓ Important Questions
        </p>

        <div className="mb-4 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-400/25 p-3">
          <p className="text-sm font-medium text-indigo-700 dark:text-indigo-200 mb-2">
            Short Questions
          </p>
          <ul className="list-disc ml-4 text-sm text-gray-700 dark:text-gray-200 space-y-1">
            {result.questions.short.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </div>

        <div className="mb-4 rounded-lg bg-purple-50 dark:bg-purple-500/15 border border-purple-200 dark:border-purple-400/25 p-3">
          <p className="text-sm font-medium text-purple-700 dark:text-purple-200 mb-2">
            Long Questions
          </p>
          <ul className="list-disc ml-4 text-sm text-gray-700 dark:text-gray-200 space-y-1">
            {result.questions.long.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </div>

        {result.questions.diagram && (
          <div className="rounded-lg bg-blue-50 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-400/25 p-3">
            <p className="text-sm font-medium text-blue-700 dark:text-blue-200 mb-2">
              Diagram Question
            </p>
            <ul className="list-disc ml-4 text-sm text-gray-700 dark:text-gray-200 space-y-1">
              <li>{result.questions.diagram}</li>
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}

export default Sidebar;
