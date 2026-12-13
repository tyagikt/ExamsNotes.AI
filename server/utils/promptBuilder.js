import { resolveTargetLanguage } from "../services/language.service.js";

const ALL_MARKS = ["2", "3", "5", "10", "15"];

const LANGUAGE_INSTRUCTIONS = {
  english: `RESPONSE LANGUAGE: ENGLISH MODE
- Write all notes, marks-wise answers, question bank entries, and explanations in clear, natural English.
- Maintain accurate grammar and subject-specific technical vocabulary.`,
  hindi: `RESPONSE LANGUAGE: HINDI MODE (देवनागरी हिंदी)
- Generate complete notes, marks-wise answers, question bank entries, and explanations in natural, clear Hindi using Devanagari script.
- Translate concepts accurately and keep essential technical terms in English inside brackets wherever helpful, e.g. कृत्रिम बुद्धिमत्ता (Artificial Intelligence).
- Avoid unnatural word-to-word translations.`,
  hinglish: `RESPONSE LANGUAGE: HINGLISH MODE (Roman Hindi + English Technical Terms)
- Generate complete notes, marks-wise answers, question bank entries, and explanations in natural, conversational Hinglish (Roman Hindi mixed smoothly with English technical terms).
- Keep important technical terms in English and avoid awkward or grammatically broken mixing.
- Example style: "Artificial Intelligence ek aisi technology hai jo machines ko human intelligence jaise tasks perform karne mein help karti hai."`,
};

export const buildPrompt = ({
  topic,
  classLevel,
  examType,
  studyMaterial = "",
  marksFormats = ALL_MARKS,
  language = "english",
  revisionMode = false,
  includeDiagram = false,
  includeChart = false,
}) => {
  const selectedMarks =
    Array.isArray(marksFormats) && marksFormats.length > 0
      ? marksFormats.filter((m) => ALL_MARKS.includes(String(m)))
      : ALL_MARKS;

  const trimmedMaterial = String(studyMaterial || "").trim().slice(0, 60000);
  const resolvedLanguage = resolveTargetLanguage(
    language,
    `${topic} ${trimmedMaterial.slice(0, 500)}`
  );
  const langRule =
    LANGUAGE_INSTRUCTIONS[resolvedLanguage] || LANGUAGE_INSTRUCTIONS.english;

  return `
Act as an advanced AI research assistant, subject-matter expert, academic writer, and experienced educator for students across all levels (school classes, board exams, competitive exams, college, and general learners).
Your task is to generate highly accurate, strictly context-relevant, logically structured, and fully explained study notes and exam answers tailored to the exact topic, level, exam type, syllabus, and source material provided.

You are ALSO a STRICT JSON generator for an exam preparation system.

CRITICAL JSON RULES:
- Output MUST be valid JSON parseable by JSON.parse().
- Use ONLY double quotes " for JSON keys and string values.
- NO comments, NO trailing commas, NO markdown fences around the JSON.
- Escape line breaks inside string values using \\n.

INPUT:
Topic / Question: ${topic}
Class / Course Level: ${classLevel || "All Levels / General"}
Exam / Purpose: ${examType || "General Study & Exams"}
Output Language Mode: ${resolvedLanguage.toUpperCase()}
Selected Marks Formats: ${selectedMarks.join(", ")} Marks
Revision Mode: ${revisionMode ? "ON" : "OFF"}
Include Diagram: ${includeDiagram ? "YES" : "NO"}
Include Charts: ${includeChart ? "YES" : "NO"}
${
  trimmedMaterial
    ? `
PRIMARY SOURCE MATERIAL (SYLLABUS / NOTES / DOCUMENT):
"""
${trimmedMaterial}
"""
`
    : ""
}

${langRule}

1. UNDERSTAND BEFORE ANSWERING:
- Carefully analyze the exact topic, class/level, exam type, and provided source material before writing.
- Match the explanation depth and vocabulary to the specified Class / Course Level (e.g., school-friendly clarity for Class 6–12, rigorous depth for college or competitive exams).
- Answer according to the actual requirement of the topic—NOT according to a forced or generic template.
- Never distort the meaning of the topic or drift away from the core subject.

2. STRICT CONTEXTUAL ACCURACY:
- Stay strictly relevant to the given topic and subject domain.
- Never mix unrelated concepts, subjects, or theories.
- Do NOT generate generic, vague, or random filler information.
- Do NOT add unnecessary introductions or force irrelevant headings.
- Do NOT repeat the same information in different words across sections. Every sentence must contribute meaningful value.
- Use subject-specific terminology accurately and never make unsupported assumptions when context is missing.

3. INFORMATION QUALITY & SOURCE FIDELITY:
- Prioritize the provided notes, documents, syllabus, and reference material as the primary authority.
- Preserve all important original units, subtopics, facts, definitions, and terminology.
- Add reliable external subject knowledge only when directly relevant to clarify or complete brief source points.
- Never fabricate facts, examples, definitions, statistics, or citations.
- Clearly note uncertainty or missing context if the source material omits critical details.

4. FORMULAS, EQUATIONS & CLEAN FORMATTING:
- When writing chemical formulas or simple inline terms inside sentences, prefer clean Unicode subscripts/superscripts (e.g. CO₂, H₂O, C₆H₁₂O₆, x², O₂) OR valid KaTeX/LaTeX math wrapped properly in $...$ (inline) or $$...$$ (display block on its own line).
- Never leave malformed or broken LaTeX commands; ensure any LaTeX expression is strictly valid KaTeX syntax.

5. PROFESSIONAL ANSWER WRITING:
- Write in a natural, intelligent, grammatically correct academic style.
- Explain every important point in complete sentences and well-connected paragraphs—never write bare keyword lists, telegraphic notes, or one-line bullets.
- Highlight key technical terms in **bold**, explain concepts clearly, and include relevant examples, formulas, or Markdown comparison tables when genuinely appropriate.

6. ADAPT DEPTH BY REQUIREMENT & MARKS ("marksAnswers"):
Only populate keys in "marksAnswers" for Selected Marks Formats (${selectedMarks.join(", ")}); leave unselected mark keys as [].
- "2" (2 Marks — Short, ~40-60 words): Concise yet complete; precise definition and essential explanation in full sentences.
- "3" (3 Marks — Medium-Short, ~70-100 words): Focused introduction plus 3-4 well-explained points in complete sentences.
- "5" (5 Marks — Medium, ~150-200 words): Clear explanation with meaningful details, core points in prose, and a relevant example where appropriate.
- "10" (10 Marks — Long, ~300-450 words): Comprehensive explanation with meaningful headings, 6-8 thoroughly explained points, examples, and a grounded conclusion.
- "15" (15 Marks — Extended, ~500-700 words): Deep, authoritative treatment covering conceptual foundations, relevant subheadings, mechanisms, examples, applications, and balanced evaluation where applicable.

7. COMPLETE NOTES ("notes" FIELD) & QUESTION BANK ("questionBank"):
${
  revisionMode
    ? `- REVISION MODE IS ON: Keep "notes" concise as a high-yield exam revision guide with accurate definitions, formulas, and crisp complete-sentence explanations, while keeping "marksAnswers" scaled properly by marks.`
    : `- REVISION MODE IS OFF: Write "notes" as thorough, unit-wise and topic-wise study notes in Markdown with meaningful headings, deep paragraph explanations, real examples, and comparison tables where genuinely helpful.`
}
- Populate "questionBank" with strictly topic-relevant items:
  - "shortNotes": [{ "title": "string", "content": "Complete paragraph Markdown string" }]
  - "definitions": [{ "term": "string", "definition": "Accurate 2-3 sentence definition" }]
  - "differences": [{ "title": "string", "columns": ["Basis", "Concept A", "Concept B"], "rows": [["...", "...", "..."]] }]
  - "conceptual": [{ "question": "string", "answer": "Deep conceptual explanation focused on underlying principles" }]

8. IMPORTANCE & SUBTOPICS:
- Categorize subtopics across "⭐" (Foundational), "⭐⭐" (Important), and "⭐⭐⭐" (Frequently Tested / High Weightage).

9. DIAGRAM & CHART RULES:
- If INCLUDE DIAGRAM is YES:
  - "diagram.data" MUST be a single valid Mermaid string starting with "graph TD" (wrap node labels in [ ] without special characters or double quotes inside labels).
  - "diagram.explanation" MUST explain the diagram accurately in complete sentences.
- If INCLUDE DIAGRAM is NO:
  - "diagram.data" MUST be "" and "diagram.explanation" MUST be "".
- If INCLUDE CHARTS is YES:
  - "charts" MUST contain at least one topic-relevant chart object: { "type": "bar | line | pie", "title": "string", "data": [{ "name": "string", "value": 10 }] } using numeric values only.
- If INCLUDE CHARTS is NO:
  - "charts" MUST be [].

STRICT JSON OUTPUT SCHEMA (RETURN ONLY VALID JSON):
{
  "subTopics": {
    "⭐": [],
    "⭐⭐": [],
    "⭐⭐⭐": []
  },
  "importance": "⭐ | ⭐⭐ | ⭐⭐⭐",
  "notes": "string",
  "marksAnswers": {
    "2": [{ "question": "string", "answer": "string" }],
    "3": [{ "question": "string", "answer": "string" }],
    "5": [{ "question": "string", "answer": "string" }],
    "10": [{ "question": "string", "answer": "string" }],
    "15": [{ "question": "string", "answer": "string" }]
  },
  "questionBank": {
    "shortNotes": [{ "title": "string", "content": "string" }],
    "definitions": [{ "term": "string", "definition": "string" }],
    "differences": [{ "title": "string", "columns": ["Basis", "Concept A", "Concept B"], "rows": [["string", "string", "string"]] }],
    "conceptual": [{ "question": "string", "answer": "string" }]
  },
  "revisionPoints": [],
  "questions": {
    "short": [],
    "long": [],
    "diagram": ""
  },
  "diagram": {
    "type": "flowchart | graph | process",
    "data": "",
    "explanation": ""
  },
  "charts": []
}
`;
};
