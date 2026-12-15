import express from "express";
import multer from "multer";
import isAuth, { optionalAuth } from "../middleware/isAuth.js";
import { generateNotes } from "../controllers/generate.controller.js";
import {
  deleteNotes,
  getMyNotes,
  getSingleNotes,
  translateNotes,
  translateQuestionText,
} from "../controllers/notes.controller.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = [
      "application/pdf",
      "text/plain",
      "text/markdown",
      "text/csv",
    ];
    const extAllowed = /\.(pdf|txt|md|markdown|csv)$/i.test(file.originalname || "");
    if (allowed.includes(file.mimetype) || extAllowed) {
      cb(null, true);
    } else {
      cb(new Error("Only PDF, TXT, MD, or CSV files are supported"));
    }
  },
});

const handleOptionalUpload = (req, res, next) => {
  upload.single("file")(req, res, (err) => {
    if (err) {
      return res.status(400).json({ message: err.message || "File upload failed" });
    }
    next();
  });
};

const notesRouter = express.Router();

notesRouter.post("/generate-notes", optionalAuth, handleOptionalUpload, generateNotes);
notesRouter.post("/translate", optionalAuth, translateNotes);
notesRouter.post("/translate-text", optionalAuth, translateQuestionText);
notesRouter.get("/getnotes", isAuth, getMyNotes);
notesRouter.get("/:id", isAuth, getSingleNotes);
notesRouter.delete("/:id", isAuth, deleteNotes);

export default notesRouter;
