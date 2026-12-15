import { createNote, findUserById } from "../services/dataStore.js";
import { generateNotesContent } from "../services/gemini.services.js";
import { buildPrompt } from "../utils/promptBuilder.js";

const parseBool = (val) => val === true || val === "true";

const parseMarksFormats = (val) => {
  const valid = ["2", "3", "5", "10", "15"];
  if (Array.isArray(val)) {
    const filtered = val.map(String).filter((m) => valid.includes(m));
    return filtered.length > 0 ? filtered : valid;
  }
  if (typeof val === "string" && val.trim()) {
    try {
      const parsed = JSON.parse(val);
      if (Array.isArray(parsed)) {
        const filtered = parsed.map(String).filter((m) => valid.includes(m));
        return filtered.length > 0 ? filtered : valid;
      }
    } catch {
      const split = val.split(",").map((s) => s.trim()).filter((m) => valid.includes(m));
      if (split.length > 0) return split;
    }
  }
  return valid;
};

const extractTextFromFile = async (file) => {
  if (!file || !file.buffer) return "";
  const isPdf =
    file.mimetype === "application/pdf" || /\.pdf$/i.test(file.originalname || "");

  if (isPdf) {
    if (typeof globalThis.DOMMatrix === "undefined") {
      globalThis.DOMMatrix = class DOMMatrix {};
    }
    if (typeof globalThis.ImageData === "undefined") {
      globalThis.ImageData = class ImageData {};
    }
    if (typeof globalThis.Path2D === "undefined") {
      globalThis.Path2D = class Path2D {};
    }
    const { PDFParse } = await import("pdf-parse");
    const parser = new PDFParse({ data: file.buffer });
    try {
      const textResult = await parser.getText();
      return (textResult?.text || "").trim();
    } finally {
      await parser.destroy().catch(() => {});
    }
  }

  return file.buffer.toString("utf-8").trim();
};

const deriveTopicFromMaterial = (text, fileName) => {
  if (fileName) {
    const base = fileName.replace(/\.[^/.]+$/, "").replace(/[_-]+/g, " ").trim();
    if (base) return base.slice(0, 80);
  }
  const firstLine = String(text || "")
    .split(/\r?\n/)
    .map((l) => l.replace(/^[-*#\d.)\s]+/, "").trim())
    .find((l) => l.length >= 3);
  return firstLine ? firstLine.slice(0, 80) : "Exam & Study Notes";
};

export const generateNotes = async (req, res) => {
  try {
    const body = req.body || {};
    const topicInput = String(body.topic || "").trim();
    const classLevel = String(body.classLevel || "").trim();
    const examType = String(body.examType || "").trim();
    const pastedMaterial = String(body.studyMaterial || "").trim();
    const revisionMode = parseBool(body.revisionMode);
    const includeDiagram = parseBool(body.includeDiagram);
    const includeChart = parseBool(body.includeChart);
    const marksFormats = parseMarksFormats(body.marksFormats);
    const language = String(body.language || "english").trim();

    let extractedFileText = "";
    const sourceFileName = req.file?.originalname || "";
    if (req.file) {
      try {
        extractedFileText = await extractTextFromFile(req.file);
      } catch (err) {
        return res.status(400).json({
          message: `Could not read uploaded file (${sourceFileName}): ${err.message}`,
        });
      }
    }

    const combinedMaterial = [pastedMaterial, extractedFileText]
      .filter(Boolean)
      .join("\n\n---\n\n");

    if (!topicInput && !combinedMaterial) {
      return res.status(400).json({
        message: "Please enter a topic, paste your syllabus/notes, or upload a PDF/text file.",
      });
    }

    const user = req.userId ? await findUserById(req.userId) : null;
    if (req.userId && !user) {
      return res.status(404).json({ message: "User not found" });
    }

    const cleanTopic =
      topicInput || deriveTopicFromMaterial(combinedMaterial, sourceFileName);

    const prompt = buildPrompt({
      topic: cleanTopic,
      classLevel,
      examType,
      studyMaterial: combinedMaterial,
      marksFormats,
      language,
      revisionMode,
      includeDiagram,
      includeChart,
    });

    const aiResponse = await generateNotesContent(prompt, {
      topic: cleanTopic,
      classLevel,
      examType,
      studyMaterial: combinedMaterial,
      marksFormats,
      language,
      revisionMode,
      includeDiagram,
      includeChart,
    });

    let noteId = null;
    if (user) {
      const saved = await createNote({
        userId: req.userId,
        topic: cleanTopic,
        classLevel,
        examType,
        revisionMode,
        includeDiagram,
        includeChart,
        hasStudyMaterial: Boolean(combinedMaterial),
        sourceFileName,
        marksFormats,
        language: aiResponse.language || language,
        content: aiResponse,
      });

      if (!saved) {
        return res.status(404).json({ message: "User not found" });
      }
      noteId = saved.notes._id;
    }

    return res.status(200).json({
      data: aiResponse,
      topic: cleanTopic,
      noteId,
      isDemo: Boolean(aiResponse.isDemo),
    });
  } catch (error) {
    console.error("Generate notes error:", error);
    return res.status(500).json({
      error: "AI generation failed",
      message: error.message || "Failed to generate notes",
    });
  }
};
