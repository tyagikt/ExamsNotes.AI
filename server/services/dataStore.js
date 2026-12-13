import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import UserModel from "../models/user.model.js";
import Notes from "../models/notes.model.js";
import { isMongoConnected } from "../utils/connectDb.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = process.env.VERCEL ? "/tmp" : path.resolve(__dirname, "../data");
const DB_FILE = path.join(DATA_DIR, process.env.VERCEL ? "examnotes-db.json" : "db.json");

let writeQueue = Promise.resolve();

const createObjectId = () => crypto.randomBytes(12).toString("hex");

async function readLocalDb() {
  try {
    const raw = await fs.readFile(DB_FILE, "utf-8");
    const parsed = JSON.parse(raw);
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
    };
  } catch {
    return { users: [], notes: [] };
  }
}

async function writeLocalDb(data) {
  writeQueue = writeQueue.then(async () => {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(DB_FILE, JSON.stringify(data, null, 2), "utf-8");
  });
  return writeQueue;
}

export function sanitizeUser(user) {
  if (!user) return null;
  const plain = typeof user.toObject === "function" ? user.toObject() : { ...user };
  delete plain.passwordHash;
  return plain;
}

export async function findUserById(userId) {
  if (!userId) return null;
  if (isMongoConnected()) {
    const user = await UserModel.findById(userId);
    return sanitizeUser(user);
  }
  const db = await readLocalDb();
  const user = db.users.find((u) => String(u._id) === String(userId));
  return sanitizeUser(user);
}

export async function findUserByEmail(email, { includeSecret = false } = {}) {
  const normalized = String(email || "").trim().toLowerCase();
  if (!normalized) return null;

  if (isMongoConnected()) {
    const user = await UserModel.findOne({ email: normalized });
    if (!user) return null;
    return includeSecret ? user.toObject() : sanitizeUser(user);
  }

  const db = await readLocalDb();
  const user = db.users.find((u) => String(u.email).toLowerCase() === normalized);
  if (!user) return null;
  return includeSecret ? { ...user } : sanitizeUser(user);
}

export async function createUser({ name, email, passwordHash = null, authProvider = "google" }) {
  const normalized = String(email || "").trim().toLowerCase();
  if (isMongoConnected()) {
    const user = await UserModel.create({
      name,
      email: normalized,
      passwordHash,
      authProvider,
    });
    return sanitizeUser(user);
  }

  const db = await readLocalDb();
  const now = new Date().toISOString();
  const newUser = {
    _id: createObjectId(),
    name,
    email: normalized,
    passwordHash,
    authProvider,
    notes: [],
    createdAt: now,
    updatedAt: now,
  };
  db.users.push(newUser);
  await writeLocalDb(db);
  return sanitizeUser(newUser);
}

export async function createNote({
  userId,
  topic,
  classLevel,
  examType,
  revisionMode,
  includeDiagram,
  includeChart,
  hasStudyMaterial = false,
  sourceFileName = "",
  marksFormats = ["2", "3", "5", "10", "15"],
  language = "english",
  content,
}) {
  if (isMongoConnected()) {
    const user = await UserModel.findById(userId);
    if (!user) return null;
    const notes = await Notes.create({
      user: user._id,
      topic,
      classLevel,
      examType,
      revisionMode,
      includeDiagram,
      includeChart,
      hasStudyMaterial,
      sourceFileName,
      marksFormats,
      language,
      content,
    });
    if (!Array.isArray(user.notes)) user.notes = [];
    user.notes.push(notes._id);
    await user.save();
    return { notes: notes.toObject() };
  }

  const db = await readLocalDb();
  const userIdx = db.users.findIndex((u) => String(u._id) === String(userId));
  if (userIdx === -1) return null;

  const now = new Date().toISOString();
  const note = {
    _id: createObjectId(),
    user: String(userId),
    topic,
    classLevel,
    examType,
    revisionMode: Boolean(revisionMode),
    includeDiagram: Boolean(includeDiagram),
    includeChart: Boolean(includeChart),
    hasStudyMaterial: Boolean(hasStudyMaterial),
    sourceFileName: sourceFileName || "",
    marksFormats: Array.isArray(marksFormats) ? marksFormats : ["2", "3", "5", "10", "15"],
    language: language || "english",
    content,
    createdAt: now,
    updatedAt: now,
  };
  db.notes.push(note);

  const user = db.users[userIdx];
  if (!Array.isArray(user.notes)) user.notes = [];
  user.notes.push(note._id);
  user.updatedAt = now;

  await writeLocalDb(db);
  return { notes: note };
}

export async function getNotesByUser(userId) {
  if (isMongoConnected()) {
    return Notes.find({ user: userId })
      .select(
        "topic classLevel examType revisionMode includeDiagram includeChart hasStudyMaterial sourceFileName createdAt"
      )
      .sort({ createdAt: -1 })
      .lean();
  }

  const db = await readLocalDb();
  return db.notes
    .filter((n) => String(n.user) === String(userId))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map(
      ({
        _id,
        topic,
        classLevel,
        examType,
        revisionMode,
        includeDiagram,
        includeChart,
        hasStudyMaterial,
        sourceFileName,
        createdAt,
      }) => ({
        _id,
        topic,
        classLevel,
        examType,
        revisionMode,
        includeDiagram,
        includeChart,
        hasStudyMaterial,
        sourceFileName,
        createdAt,
      })
    );
}

export async function getSingleNoteByUser(noteId, userId) {
  if (isMongoConnected()) {
    return Notes.findOne({ _id: noteId, user: userId }).lean();
  }

  const db = await readLocalDb();
  return (
    db.notes.find(
      (n) => String(n._id) === String(noteId) && String(n.user) === String(userId)
    ) || null
  );
}

export async function deleteNoteByUser(noteId, userId) {
  if (isMongoConnected()) {
    const deleted = await Notes.findOneAndDelete({ _id: noteId, user: userId });
    if (!deleted) return false;
    await UserModel.findByIdAndUpdate(userId, { $pull: { notes: deleted._id } });
    return true;
  }

  const db = await readLocalDb();
  const initialLen = db.notes.length;
  db.notes = db.notes.filter(
    (n) => !(String(n._id) === String(noteId) && String(n.user) === String(userId))
  );
  if (db.notes.length === initialLen) return false;

  const user = db.users.find((u) => String(u._id) === String(userId));
  if (user && Array.isArray(user.notes)) {
    user.notes = user.notes.filter((id) => String(id) !== String(noteId));
  }
  await writeLocalDb(db);
  return true;
}
