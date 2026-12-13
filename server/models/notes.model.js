import mongoose from "mongoose";

const notesSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "UserModel",
      required: true,
    },
    topic: {
      type: String,
      required: true,
    },
    classLevel: String,
    examType: String,
    revisionMode: {
      type: Boolean,
      default: false,
    },
    includeDiagram: Boolean,
    includeChart: Boolean,
    hasStudyMaterial: {
      type: Boolean,
      default: false,
    },
    sourceFileName: String,
    marksFormats: {
      type: [String],
      default: ["2", "3", "5", "10", "15"],
    },
    language: {
      type: String,
      default: "english",
    },
    content: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
  },
  { timestamps: true }
);

const Notes = mongoose.model("Notes", notesSchema);

export default Notes;
