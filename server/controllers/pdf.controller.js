import PDFDocument from "pdfkit";

const SUBSCRIPT_MAP = {
  "0": "₀",
  "1": "₁",
  "2": "₂",
  "3": "₃",
  "4": "₄",
  "5": "₅",
  "6": "₆",
  "7": "₇",
  "8": "₈",
  "9": "₉",
};

const cleanLatexForPdf = (input) => {
  return String(input || "")
    .replace(/\\xrightarrow\[([^\]]*)\]\{([^}]*)\}/g, (_, below, above) => {
      const top = above.replace(/\\text\{([^}]*)\}/g, "$1").trim();
      const bot = below.replace(/\\text\{([^}]*)\}/g, "$1").trim();
      const label = [top, bot].filter(Boolean).join(" / ");
      return label ? ` --[${label}]--> ` : " -> ";
    })
    .replace(/\\text\{([^}]*)\}/g, "$1")
    .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, "($1)/($2)")
    .replace(/\\rightarrow|\\to/g, " -> ")
    .replace(/\\leftrightarrow/g, " <-> ")
    .replace(/\\times/g, " x ")
    .replace(/\\cdot/g, " · ")
    .replace(/\\leq/g, " <= ")
    .replace(/\\geq/g, " >= ")
    .replace(/\\neq/g, " != ")
    .replace(/_\{([0-9]+)\}/g, (_, digits) =>
      digits.split("").map((d) => SUBSCRIPT_MAP[d] || d).join("")
    )
    .replace(/_([0-9])/g, (_, d) => SUBSCRIPT_MAP[d] || d)
    .replace(/\^\{([^}]*)\}/g, "^($1)")
    .replace(/\$\$([\s\S]*?)\$\$/g, "$1")
    .replace(/\$([^$]+)\$/g, "$1")
    .replace(/\\/g, "");
};

const cleanMarkdown = (text) => {
  if (typeof text !== "string") return "";
  return cleanLatexForPdf(text)
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^>\s?/gm, "")
    .trim();
};

export const pdfDownload = async (req, res) => {
  try {
    const { result, topic } = req.body;

    if (!result || typeof result !== "object") {
      return res.status(400).json({ error: "No content provided" });
    }

    const doc = new PDFDocument({ margin: 50 });
    const safeTitle = String(topic || "ExamNotesAI").replace(/[^a-zA-Z0-9_-]+/g, "_");

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${safeTitle}.pdf"`);

    doc.pipe(res);

    doc
      .fontSize(20)
      .text(topic ? `ExamNotes AI — ${topic}` : "ExamNotes AI", { align: "center" });
    doc.moveDown();

    if (result.importance) {
      doc.fontSize(13).text(`Exam Importance: ${result.importance}`);
      doc.moveDown();
    }

    if (result.subTopics && typeof result.subTopics === "object") {
      doc.fontSize(16).text("Syllabus Sub-Topics (Priority-Wise)");
      doc.moveDown(0.4);
      Object.entries(result.subTopics).forEach(([star, topics]) => {
        if (!Array.isArray(topics) || topics.length === 0) return;
        doc.moveDown(0.3);
        doc.fontSize(12.5).text(`${star} Priority:`);
        topics.forEach((t) => {
          doc.fontSize(11).text(`• ${cleanMarkdown(t)}`);
        });
      });
      doc.moveDown();
    }

    if (result.notes) {
      doc.fontSize(16).text("Complete Exam Notes");
      doc.moveDown(0.4);
      doc.fontSize(11).text(cleanMarkdown(result.notes), { lineGap: 3 });
      doc.moveDown();
    }

    if (result.marksAnswers && typeof result.marksAnswers === "object") {
      const markKeys = ["2", "3", "5", "10", "15"].filter(
        (m) => Array.isArray(result.marksAnswers[m]) && result.marksAnswers[m].length > 0
      );

      if (markKeys.length > 0) {
        doc.fontSize(16).text("Marks-Wise Exam Answers");
        doc.moveDown(0.5);

        markKeys.forEach((mark) => {
          doc.fontSize(14).text(`${mark} Marks Answers`);
          doc.moveDown(0.3);
          result.marksAnswers[mark].forEach((qa, idx) => {
            doc.fontSize(12).text(`Q${idx + 1}. ${cleanMarkdown(qa.question || "")}`);
            doc.moveDown(0.2);
            doc.fontSize(11).text(cleanMarkdown(qa.answer || ""), { lineGap: 2 });
            doc.moveDown(0.6);
          });
        });
      }
    }

    const qb = result.questionBank;
    if (qb && typeof qb === "object") {
      const hasQb =
        (Array.isArray(qb.definitions) && qb.definitions.length > 0) ||
        (Array.isArray(qb.shortNotes) && qb.shortNotes.length > 0) ||
        (Array.isArray(qb.differences) && qb.differences.length > 0) ||
        (Array.isArray(qb.conceptual) && qb.conceptual.length > 0);

      if (hasQb) {
        doc.fontSize(16).text("Exam Question Bank");
        doc.moveDown(0.4);

        if (Array.isArray(qb.definitions) && qb.definitions.length > 0) {
          doc.fontSize(13).text("Key Definitions:");
          qb.definitions.forEach((d) => {
            doc.fontSize(11).text(`• ${cleanMarkdown(d.term)}: ${cleanMarkdown(d.definition)}`);
          });
          doc.moveDown(0.5);
        }

        if (Array.isArray(qb.shortNotes) && qb.shortNotes.length > 0) {
          doc.fontSize(13).text("Short Notes:");
          qb.shortNotes.forEach((s) => {
            doc.fontSize(11.5).text(cleanMarkdown(s.title));
            doc.fontSize(11).text(cleanMarkdown(s.content));
            doc.moveDown(0.3);
          });
          doc.moveDown(0.4);
        }

        if (Array.isArray(qb.differences) && qb.differences.length > 0) {
          doc.fontSize(13).text("Difference-Between Comparisons:");
          qb.differences.forEach((diff) => {
            doc.fontSize(11.5).text(cleanMarkdown(diff.title || "Comparison"));
            if (Array.isArray(diff.columns)) {
              doc.fontSize(10.5).text(diff.columns.map(cleanMarkdown).join(" | "));
            }
            if (Array.isArray(diff.rows)) {
              diff.rows.forEach((r) => {
                doc.fontSize(10.5).text(Array.isArray(r) ? r.map(cleanMarkdown).join(" | ") : "");
              });
            }
            doc.moveDown(0.4);
          });
        }

        if (Array.isArray(qb.conceptual) && qb.conceptual.length > 0) {
          doc.fontSize(13).text("Conceptual Questions:");
          qb.conceptual.forEach((c, idx) => {
            doc.fontSize(11.5).text(`Q${idx + 1}. ${cleanMarkdown(c.question)}`);
            doc.fontSize(11).text(cleanMarkdown(c.answer));
            doc.moveDown(0.4);
          });
        }
      }
    }

    if (result.diagram?.explanation) {
      doc.fontSize(14).text("Diagram Explanation");
      doc.moveDown(0.3);
      doc.fontSize(11).text(cleanMarkdown(result.diagram.explanation));
      doc.moveDown();
    }

    if (Array.isArray(result.revisionPoints) && result.revisionPoints.length > 0) {
      doc.fontSize(16).text("Quick Revision Points");
      doc.moveDown(0.4);
      result.revisionPoints.forEach((p) => {
        doc.fontSize(11).text(`• ${cleanMarkdown(p)}`);
      });
      doc.moveDown();
    }

    const questions = result.questions || {};
    const hasQuestions =
      (Array.isArray(questions.short) && questions.short.length > 0) ||
      (Array.isArray(questions.long) && questions.long.length > 0) ||
      Boolean(questions.diagram);

    if (hasQuestions) {
      doc.fontSize(16).text("Important Exam Questions");
      doc.moveDown(0.4);

      if (Array.isArray(questions.short) && questions.short.length > 0) {
        doc.fontSize(13).text("Short Questions:");
        questions.short.forEach((q) => {
          doc.fontSize(11).text(`• ${cleanMarkdown(q)}`);
        });
        doc.moveDown(0.4);
      }

      if (Array.isArray(questions.long) && questions.long.length > 0) {
        doc.fontSize(13).text("Long Questions:");
        questions.long.forEach((q) => {
          doc.fontSize(11).text(`• ${cleanMarkdown(q)}`);
        });
        doc.moveDown(0.4);
      }

      if (questions.diagram) {
        doc.fontSize(13).text("Diagram Question:");
        doc.fontSize(11).text(`• ${cleanMarkdown(questions.diagram)}`);
      }
    }

    doc.end();
  } catch (error) {
    console.error("PDF generation error:", error);
    if (!res.headersSent) {
      return res.status(500).json({ error: "Failed to generate PDF" });
    }
  }
};
