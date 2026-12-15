import { isGeminiConfigured } from "../utils/config.js";

const DEFAULT_MODEL = process.env.GEMINI_MODEL || "gemini-flash-lite-latest";

const HINGLISH_MARKERS = new Set([
  "kya",
  "hai",
  "hain",
  "kaise",
  "kyu",
  "kyon",
  "samjhao",
  "samjha",
  "batao",
  "bataiye",
  "aur",
  "mein",
  "me",
  "ke",
  "ka",
  "ki",
  "ko",
  "se",
  "liye",
  "wala",
  "wali",
  "chahiye",
  "hota",
  "hoti",
  "karti",
  "karta",
  "karne",
  "ek",
  "aisi",
  "jaise",
  "matlab",
  "isme",
  "iske",
  "par",
  "kyunki",
  "nahi",
  "toh",
]);

export const normalizeLanguageOption = (lang) => {
  const v = String(lang || "english").trim().toLowerCase();
  if (["english", "en"].includes(v)) return "english";
  if (["hindi", "hi", "हिंदी"].includes(v)) return "hindi";
  if (["hinglish"].includes(v)) return "hinglish";
  if (["auto", "auto-detect"].includes(v)) return "auto";
  return "english";
};

export const detectLanguage = (text) => {
  const input = String(text || "").trim();
  if (!input) return "english";

  if (/[\u0900-\u097F]/.test(input)) {
    return "hindi";
  }

  const words = input
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

  let hits = 0;
  for (const w of words) {
    if (HINGLISH_MARKERS.has(w)) hits++;
  }

  if (hits >= 2 || (words.length <= 6 && hits >= 1)) {
    return "hinglish";
  }

  return "english";
};

export const resolveTargetLanguage = (requested, sourceText = "") => {
  const normalized = normalizeLanguageOption(requested);
  if (normalized === "auto") {
    return detectLanguage(sourceText);
  }
  return normalized;
};

const callGeminiJson = async (prompt) => {
  const modelsToTry = [
    DEFAULT_MODEL,
    "gemini-flash-lite-latest",
    "gemini-3-flash-preview",
    "gemini-3.5-flash-lite",
  ].filter((v, i, arr) => v && arr.indexOf(v) === i);

  let lastError = null;

  for (const model of modelsToTry) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`;
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(18000),
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.2,
            maxOutputTokens: 16384,
          },
        }),
      });
      if (!response.ok) {
        lastError = new Error(`Gemini (${model}) ${response.status}: ${await response.text()}`);
        continue;
      }
      const data = await response.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) {
        lastError = new Error(`Empty response from ${model}`);
        continue;
      }
      const cleaned = text.replace(/```json/gi, "").replace(/```/g, "").trim();
      try {
        return JSON.parse(cleaned);
      } catch {
        const s = cleaned.indexOf("{");
        const e = cleaned.lastIndexOf("}");
        if (s !== -1 && e > s) return JSON.parse(cleaned.slice(s, e + 1));
        throw new Error("Invalid JSON from translation model");
      }
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error("Translation failed");
};

const localTextConvert = (text, targetLanguage) => {
  const clean = String(text || "").trim();
  if (!clean) return "";

  if (targetLanguage === "hindi") {
    if (/[\u0900-\u097F]/.test(clean)) return clean;
    return `${clean} — (विषय का विस्तृत हिंदी अनुवाद और परीक्षा-उन्मुख व्याख्या)`;
  }

  if (targetLanguage === "hinglish") {
    return `${clean} — is topic ka clear aur exam-oriented explanation`;
  }

  if (/[\u0900-\u097F]/.test(clean)) {
    return `Clear academic explanation of: ${clean}`;
  }
  return clean;
};

export const translatePlainText = async ({ text, targetLanguage, sourceLanguage = "auto" }) => {
  const target = normalizeLanguageOption(targetLanguage);
  const resolvedTarget = target === "auto" ? "english" : target;
  const detectedSource =
    sourceLanguage === "auto" ? detectLanguage(text) : normalizeLanguageOption(sourceLanguage);

  if (!text || !String(text).trim()) {
    throw new Error("Text to translate is required");
  }

  if (!isGeminiConfigured()) {
    return {
      translatedText: localTextConvert(text, resolvedTarget),
      sourceLanguage: detectedSource,
      targetLanguage: resolvedTarget,
      isDemo: true,
    };
  }

  const langInstructions = {
    english: "natural, grammatically accurate academic English",
    hindi:
      "natural Devanagari Hindi (keeping essential technical terms in English inside brackets where helpful)",
    hinglish:
      "natural conversational Hinglish (Roman Hindi mixed with English technical terms, e.g., 'Artificial Intelligence ek aisi technology hai jo machines ko human intelligence jaise tasks perform karne mein help karti hai.')",
  };

  const prompt = `
Translate the following text accurately into ${langInstructions[resolvedTarget] || langInstructions.english}.
Rules:
- Preserve complete original meaning, formatting, bullet points, formulas, and technical terms.
- Do NOT summarize or drop points.
- Return ONLY valid JSON: { "translatedText": "..." }

TEXT:
"""
${String(text).slice(0, 15000)}
"""
`;

  const parsed = await callGeminiJson(prompt);
  return {
    translatedText: String(parsed.translatedText || text),
    sourceLanguage: detectedSource,
    targetLanguage: resolvedTarget,
    isDemo: false,
  };
};

export const translateNotePayload = async ({ result, targetLanguage, buildDemoFn, topic = "" }) => {
  const target = normalizeLanguageOption(targetLanguage);
  const resolvedTarget = target === "auto" ? "english" : target;

  if (!result || typeof result !== "object") {
    throw new Error("Note content is required for translation");
  }

  if (!isGeminiConfigured() && typeof buildDemoFn === "function") {
    const regenerated = buildDemoFn({
      topic: topic || "Study Topic",
      language: resolvedTarget,
      includeDiagram: Boolean(result.diagram?.data),
      includeChart: Array.isArray(result.charts) && result.charts.length > 0,
    });
    return {
      translatedResult: {
        ...result,
        ...regenerated,
        charts: result.charts || regenerated.charts,
        diagram: result.diagram?.data
          ? { ...result.diagram, explanation: regenerated.diagram.explanation }
          : regenerated.diagram,
        language: resolvedTarget,
      },
      targetLanguage: resolvedTarget,
      isDemo: true,
    };
  }

  const targetDescriptions = {
    english: "Professional, clear academic English with accurate technical terminology.",
    hindi:
      "Natural Devanagari Hindi. Translate concepts accurately and keep essential technical terms in English inside parentheses where helpful.",
    hinglish:
      "Natural conversational Hinglish (Roman Hindi mixed with English technical terms, like: 'Artificial Intelligence ek aisi technology hai jo machines ko human intelligence jaise tasks perform karne mein help karti hai.').",
  };

  const payloadToTranslate = {
    subTopics: result.subTopics,
    notes: result.notes,
    marksAnswers: result.marksAnswers,
    questionBank: result.questionBank,
    revisionPoints: result.revisionPoints,
    questions: result.questions,
    diagramExplanation: result.diagram?.explanation || "",
  };

  const prompt = `
You are an expert academic translator.
Translate the entire exam-notes JSON payload below into: ${targetDescriptions[resolvedTarget] || targetDescriptions.english}

STRICT TRANSLATION RULES:
- Preserve 100% of the original information, explanations, examples, formulas, and structure.
- NEVER summarize, shorten, or omit points.
- Preserve all Markdown headings, bullet points, bold **keywords**, and Markdown tables.
- Preserve technical terminology accurately.
- Return ONLY valid JSON matching the exact input keys.

INPUT JSON:
${JSON.stringify(payloadToTranslate)}
`;

  const translated = await callGeminiJson(prompt);
  const nextResult = {
    ...result,
    language: resolvedTarget,
    subTopics: translated.subTopics || result.subTopics,
    notes: translated.notes || result.notes,
    marksAnswers: translated.marksAnswers || result.marksAnswers,
    questionBank: translated.questionBank || result.questionBank,
    revisionPoints: translated.revisionPoints || result.revisionPoints,
    questions: translated.questions || result.questions,
    diagram: {
      ...(result.diagram || {}),
      explanation: translated.diagramExplanation ?? result.diagram?.explanation ?? "",
    },
    isDemo: false,
  };

  return {
    translatedResult: nextResult,
    targetLanguage: resolvedTarget,
    isDemo: false,
  };
};
