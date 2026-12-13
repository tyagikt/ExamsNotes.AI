import {
  deleteNoteByUser,
  getNotesByUser,
  getSingleNoteByUser,
} from "../services/dataStore.js";
import { buildDemoNotes } from "../services/gemini.services.js";
import {
  translateNotePayload,
  translatePlainText,
} from "../services/language.service.js";

export const getMyNotes = async (req, res) => {
  try {
    const notes = await getNotesByUser(req.userId);
    return res.status(200).json(notes);
  } catch (error) {
    return res.status(500).json({ message: `getMyNotes error: ${error.message}` });
  }
};

export const getSingleNotes = async (req, res) => {
  try {
    const notes = await getSingleNoteByUser(req.params.id, req.userId);
    if (!notes) {
      return res.status(404).json({
        message: "Notes not found",
      });
    }
    return res.status(200).json({
      _id: notes._id,
      content: notes.content,
      topic: notes.topic,
      classLevel: notes.classLevel,
      examType: notes.examType,
      language: notes.language || notes.content?.language || "english",
      createdAt: notes.createdAt,
    });
  } catch (error) {
    return res.status(500).json({ message: `getSingleNotes error: ${error.message}` });
  }
};

export const deleteNotes = async (req, res) => {
  try {
    const deleted = await deleteNoteByUser(req.params.id, req.userId);
    if (!deleted) {
      return res.status(404).json({ message: "Notes not found" });
    }
    return res.status(200).json({ message: "Note deleted successfully" });
  } catch (error) {
    return res.status(500).json({ message: `deleteNotes error: ${error.message}` });
  }
};

export const translateNotes = async (req, res) => {
  try {
    const { result, targetLanguage = "hindi", topic = "" } = req.body;
    if (!result || typeof result !== "object") {
      return res.status(400).json({ message: "Note content is required" });
    }

    const translated = await translateNotePayload({
      result,
      targetLanguage,
      topic,
      buildDemoFn: buildDemoNotes,
    });

    return res.status(200).json(translated);
  } catch (error) {
    console.error("Translate notes error:", error);
    return res.status(500).json({
      message: error.message || "Failed to translate notes",
    });
  }
};

export const translateQuestionText = async (req, res) => {
  try {
    const { text, targetLanguage = "english", sourceLanguage = "auto" } = req.body;
    if (!text || !String(text).trim()) {
      return res.status(400).json({ message: "Text is required" });
    }

    const translated = await translatePlainText({
      text,
      targetLanguage,
      sourceLanguage,
    });

    return res.status(200).json(translated);
  } catch (error) {
    console.error("Translate text error:", error);
    return res.status(500).json({
      message: error.message || "Failed to translate text",
    });
  }
};
