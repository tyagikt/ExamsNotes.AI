import { isGeminiConfigured } from "../utils/config.js";
import { resolveTargetLanguage } from "./language.service.js";

const DEFAULT_MODEL = process.env.GEMINI_MODEL || "gemini-3-flash-preview";
const ALL_MARKS = ["2", "3", "5", "10", "15"];

const normalizeMarksList = (arr) => {
  if (!Array.isArray(arr)) return [];
  return arr
    .filter((item) => item && (item.question || item.answer))
    .map((item) => ({
      question: String(item.question || "").trim(),
      answer: String(item.answer || "").trim(),
    }));
};

const normalizeQuestionBank = (qbRaw) => {
  const safe = qbRaw && typeof qbRaw === "object" ? qbRaw : {};
  return {
    shortNotes: Array.isArray(safe.shortNotes)
      ? safe.shortNotes
          .filter((x) => x && (x.title || x.content))
          .map((x) => ({ title: String(x.title || ""), content: String(x.content || "") }))
      : [],
    definitions: Array.isArray(safe.definitions)
      ? safe.definitions
          .filter((x) => x && (x.term || x.definition))
          .map((x) => ({ term: String(x.term || ""), definition: String(x.definition || "") }))
      : [],
    differences: Array.isArray(safe.differences)
      ? safe.differences
          .filter((x) => x && Array.isArray(x.columns) && Array.isArray(x.rows))
          .map((x) => ({
            title: String(x.title || "Comparison"),
            columns: x.columns.map(String),
            rows: x.rows.map((r) => (Array.isArray(r) ? r.map(String) : [])),
          }))
      : [],
    conceptual: Array.isArray(safe.conceptual)
      ? safe.conceptual
          .filter((x) => x && (x.question || x.answer))
          .map((x) => ({ question: String(x.question || ""), answer: String(x.answer || "") }))
      : [],
  };
};

const normalizeMarksAnswers = (marksRaw, activeMarks) => {
  const safe = marksRaw && typeof marksRaw === "object" ? marksRaw : {};
  const marksAnswers = {};
  for (const m of ALL_MARKS) {
    marksAnswers[m] = activeMarks.includes(m) ? normalizeMarksList(safe[m]) : [];
  }
  return marksAnswers;
};

const normalizeNotesPayload = (raw, { includeDiagram, includeChart, marksFormats, language } = {}) => {
  const safe = raw && typeof raw === "object" ? raw : {};
  const subTopicsRaw = safe.subTopics && typeof safe.subTopics === "object" ? safe.subTopics : {};
  const activeMarks =
    Array.isArray(marksFormats) && marksFormats.length > 0 ? marksFormats : ALL_MARKS;

  const marksAnswers = normalizeMarksAnswers(safe.marksAnswers, activeMarks);
  const questionBank = normalizeQuestionBank(safe.questionBank);

  const fallbackShort =
    Array.isArray(safe.questions?.short) && safe.questions.short.length > 0
      ? safe.questions.short
      : [...marksAnswers["2"], ...marksAnswers["3"]].slice(0, 4).map((q) => q.question);

  const fallbackLong =
    Array.isArray(safe.questions?.long) && safe.questions.long.length > 0
      ? safe.questions.long
      : [...marksAnswers["10"], ...marksAnswers["15"]].slice(0, 3).map((q) => q.question);

  const normalizedLang = ["english", "hindi", "hinglish"].includes(language)
    ? language
    : ["english", "hindi", "hinglish"].includes(safe.language)
    ? safe.language
    : "english";

  return {
    language: normalizedLang,
    subTopics: {
      "⭐": Array.isArray(subTopicsRaw["⭐"]) ? subTopicsRaw["⭐"] : [],
      "⭐⭐": Array.isArray(subTopicsRaw["⭐⭐"]) ? subTopicsRaw["⭐⭐"] : [],
      "⭐⭐⭐": Array.isArray(subTopicsRaw["⭐⭐⭐"]) ? subTopicsRaw["⭐⭐⭐"] : [],
    },
    importance: ["⭐", "⭐⭐", "⭐⭐⭐"].includes(safe.importance) ? safe.importance : "⭐⭐⭐",
    notes: typeof safe.notes === "string" ? safe.notes : "",
    marksAnswers,
    questionBank,
    revisionPoints: Array.isArray(safe.revisionPoints) ? safe.revisionPoints : [],
    questions: {
      short: fallbackShort,
      long: fallbackLong,
      diagram: typeof safe.questions?.diagram === "string" ? safe.questions.diagram : "",
    },
    diagram: {
      type: safe.diagram?.type || "flowchart",
      data: includeDiagram === false ? "" : typeof safe.diagram?.data === "string" ? safe.diagram.data : "",
      explanation:
        includeDiagram === false
          ? ""
          : typeof safe.diagram?.explanation === "string"
          ? safe.diagram.explanation
          : "",
    },
    charts: includeChart === false ? [] : Array.isArray(safe.charts) ? safe.charts : [],
  };
};

const extractJsonFromText = (text) => {
  const cleaned = text
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error("Model response was not valid JSON");
  }
};

const extractTopicsFromMaterial = (studyMaterial, fallbackTopic) => {
  if (!studyMaterial || typeof studyMaterial !== "string") {
    return [fallbackTopic];
  }
  const lines = studyMaterial
    .split(/\r?\n/)
    .map((l) => l.replace(/^[-*#\d.)\s]+/, "").trim())
    .filter((l) => l.length >= 4 && l.length <= 90);
  const unique = [];
  for (const line of lines) {
    if (!unique.includes(line)) unique.push(line);
    if (unique.length >= 6) break;
  }
  return unique.length > 0 ? unique : [fallbackTopic];
};

const buildEnglishBranch = ({
  cleanTopic,
  levelLabel,
  examLabel,
  studyMaterial,
  extractedUnits,
  primaryFocus,
  secondaryFocus,
  tertiaryFocus,
  activeMarks,
  revisionMode,
}) => {
  const materialNote = studyMaterial.trim()
    ? `\n> **Source Syllabus / Material Coverage**: Organized across ${extractedUnits.length} detected topic area(s): ${extractedUnits.join(", ")}.\n`
    : `\n> **Context Notice**: Generated in Local Demo Mode using the topic title ("${cleanTopic}"). Paste your syllabus/notes or configure \`GEMINI_API_KEY\` in \`server/.env\` for full live AI answers.\n`;

  const notes = revisionMode
    ? `# ${cleanTopic} — Quick Revision Notes\n${materialNote}\n## Core Definitions & Exam Concepts\n- **${cleanTopic}**: A foundational subject framework in **${levelLabel}** designed to organize theoretical principles and structured problem-solving methods for **${examLabel}**.\n- **${primaryFocus}**: Establishes the core terminology, formal assumptions, and operational boundaries required before applying advanced techniques.\n- **${secondaryFocus}**: Governs how inputs undergo systematic transformation, validation, and output verification across practical workflows.\n\n## Rapid Comparison Table\n| Parameter | Foundational Theory | Practical Application |\n|---|---|---|\n| **Primary Focus** | Formal definitions, laws, and constraints | Real-world implementation and efficiency |\n| **Exam Strategy** | State exact technical terms and assumptions | Support arguments with concrete examples |\n| **Key Pitfall** | Omitting boundary conditions | Skipping intermediate working steps |\n`
    : `# ${cleanTopic} — Complete Study & Exam Notes (${examLabel})\n${materialNote}\n## Unit 1: Conceptual Foundations of ${primaryFocus}\n### 1.1 Introduction and Formal Definition\n**${cleanTopic}** represents a core subject area for **${levelLabel}** learners because it connects foundational principles with systematic problem solving. Formally, it refers to an organized framework of rules, concepts, and analytical procedures that govern how inputs are interpreted, structured, and transformed into verifiable outcomes.\n\n### 1.2 Detailed Meaning and Characteristics\n1. **Systematic Modularity**: Rather than treating a complex topic as an indivisible block, ${cleanTopic} breaks it down into smaller, logically cohesive components. Each component has a well-defined role, making study, verification, and reasoning significantly clearer.\n2. **Deterministic Consistency**: Under clearly stated assumptions and boundary conditions, applying the core rules of **${primaryFocus}** produces predictable and reproducible outcomes.\n3. **Broad Applicability**: The principles underlying ${cleanTopic} apply equally well to foundational exercises and real-world scenarios.\n\n## Unit 2: Working Mechanism of ${secondaryFocus}\n### 2.1 Step-by-Step Process\n1. **Input Analysis and Boundary Validation**: Every workflow begins by identifying governing parameters, constraints, and initial state so invalid assumptions are caught early.\n2. **Core Transformation and Processing**: Once inputs are structured, the central rules of **${secondaryFocus}** are applied sequentially while tracking intermediate states carefully.\n3. **Verification and Output Synthesis**: Generated results are checked against expected principles and criteria before producing the final output.\n\n## Unit 3: Applications and Evaluation of ${tertiaryFocus}\n### 3.1 Advantages, Limitations, and Practical Relevance\nThe primary strength of **${cleanTopic}** lies in replacing guesswork with repeatable, transparent methodology. Students and practitioners benefit from improved accuracy, clearer reasoning, and easier fault isolation, while remaining mindful of boundary conditions in edge cases.\n`;

  const allMarksAnswers = {
    "2": [
      {
        question: `Define ${cleanTopic} and explain its primary significance.`,
        answer: `**${cleanTopic}** is a systematic conceptual and analytical framework in **${levelLabel}** that defines structured rules and procedures for interpreting inputs and producing accurate, verifiable outcomes. Its primary significance lies in providing consistent terminology, logical clarity, and a reliable foundation for solving both exam questions and practical applications in **${examLabel}**.`,
      },
      {
        question: `What is meant by ${primaryFocus}, and why is it important?`,
        answer: `**${primaryFocus}** refers to the foundational component of **${cleanTopic}** that establishes core assumptions, operational boundaries, and governing principles. It is important because every higher-level mechanism and practical application depends directly on these baseline rules to maintain correctness and clarity.`,
      },
    ],
    "3": [
      {
        question: `Explain the major characteristics of ${cleanTopic} with a suitable example.`,
        answer: `**${cleanTopic}** is an essential topic in **${levelLabel}** that enables structured analysis and reliable problem solving. Its key characteristics include:\n\n1. **Systematic Modularity**: Complex topics are divided into smaller, manageable parts so each stage can be studied and verified independently.\n2. **Predictable Consistency**: When standard conditions are met, the governing principles produce reproducible and logically sound outcomes.\n3. **Practical Adaptability**: For example, when applying **${primaryFocus}** to a workflow, separating input checks from core processing prevents errors and improves accuracy.`,
      },
    ],
    "5": [
      {
        question: `Discuss the working principles and importance of ${secondaryFocus} in ${cleanTopic}.`,
        answer: `**Introduction**: Within the study of **${cleanTopic}**, **${secondaryFocus}** plays a central role in translating definitions into a reliable, step-by-step process suitable for **${examLabel}**.\n\n**Detailed Explanation**:\n1. **Structured Input Preparation**: Before any transformation occurs, relevant parameters and constraints are explicitly defined so invalid conditions are detected immediately.\n2. **Sequential Core Processing**: The governing rules of **${secondaryFocus}** operate in an ordered sequence where each step builds logically upon the previous state.\n3. **Verification and Error Control**: After processing, the output is evaluated against expected criteria to confirm consistency and completeness.\n\n**Practical Example**: In a typical scenario involving **${primaryFocus}**, organizing tasks into preparation, transformation, and verification stages significantly reduces effort and prevents mistakes.\n\n**Conclusion**: Therefore, understanding ${secondaryFocus} is essential for writing accurate and well-structured exam answers.`,
      },
    ],
    "10": [
      {
        question: `Explain ${cleanTopic} in detail, covering its definition, core working process, advantages, limitations, and practical applications.`,
        answer: `### 1. Introduction\n**${cleanTopic}** is one of the most important foundational topics in **${levelLabel}**. In exams such as **${examLabel}**, learners are expected not only to state its formal meaning but also to explain how its components operate together in practical contexts.\n\n### 2. Definition and Meaning\nFormally, **${cleanTopic}** is defined as an organized framework of concepts, rules, and analytical techniques used to explain phenomena and convert raw inputs into dependable results. Rather than relying on trial and error, it emphasizes clear assumptions, standard terminology, and logical reasoning.\n\n### 3. Detailed Working Process\n1. **Problem Identification and Input Analysis**: The process begins by defining the scope of the task, identifying valid inputs, and stating all governing constraints clearly.\n2. **Structural Decomposition (${primaryFocus})**: Large topics are broken into smaller, logically coherent sub-parts so complex concepts become easier to understand.\n3. **Core Execution (${secondaryFocus})**: Each sub-part executes according to well-defined rules, maintaining predictable transitions between stages.\n4. **Validation and Output Synthesis**: Final outputs are verified against expected principles and boundary conditions.\n\n### 4. Key Advantages & Limitations\n5. **Improved Efficiency and Time Savings**: Organized workflows minimize redundant effort, allowing faster completion and clearer analysis.\n6. **High Reliability**: Standardized procedures ensure consistent results under identical conditions.\n7. **Sensitivity to Incomplete Assumptions**: If initial conditions are poorly defined, errors can carry forward.\n8. **Setup Overhead**: Very simple tasks may feel heavier when full formal structuring is applied.\n\n### 5. Practical Applications & Conclusion\n**${cleanTopic}** is widely applied in **${tertiaryFocus}**, academic study, and real-world problem solving, providing a strong balance between conceptual clarity and practical reliability.`,
      },
    ],
    "15": [
      {
        question: `Provide a comprehensive answer on ${cleanTopic}, discussing its conceptual foundations, classifications, complete working mechanism, advantages, limitations, real-life applications, and conclusion.`,
        answer: `### 1. Comprehensive Introduction\n**${cleanTopic}** occupies a foundational place in **${levelLabel}** studies because it bridges core theoretical principles with practical problem solving. In **${examLabel}**, a complete long answer must go beyond surface definitions to explore its structural classifications, internal working mechanism, comparative strengths, inherent limitations, and real-world significance.\n\n### 2. Detailed Meaning and Formal Definition\nAt its core, **${cleanTopic}** may be defined as a structured methodology and body of principles that governs how subject problems are formulated, analyzed, processed, and verified. By establishing explicit rules connecting initial conditions to final outcomes, it replaces informal guesswork with rigorous, reproducible reasoning.\n\n### 3. Core Concepts and Structural Classifications\n1. **Foundational Layer (${primaryFocus})**: Establishes essential definitions, rules, and boundary conditions. Without a firm grasp of these foundational elements, higher-level explanations become fragile and prone to error.\n2. **Operational Layer (${secondaryFocus})**: Translates static definitions into dynamic procedures, specifying how components interact, how intermediate states are controlled, and how transformations remain consistent.\n3. **Application Layer (${tertiaryFocus})**: Adapts general concepts to real-world constraints, optimizing performance, clarity, and reliability for concrete tasks.\n\n### 4. Complete Working Mechanism\nThe working of **${cleanTopic}** unfolds through four interconnected phases. First, **Requirement and Input Formulation** gathers relevant details and checks baseline assumptions. Second, **Modular Decomposition** isolates independent sub-problems so each can be solved clearly without unintended side effects. Third, **Systematic Execution** applies core rules step by step while preserving logical integrity. Fourth, **Verification and Refinement** evaluates the resulting output against expected standards, identifying edge cases that require adjustment.\n\n### 5. Advantages\n- **Clarity and Maintainability**: Dividing complex logic into clear stages allows learners and practitioners to inspect, verify, and update individual parts without confusion.\n- **Time and Effort Optimization**: An organized process eliminates repetitive trial-and-error work, enabling complex questions to be solved accurately.\n- **Scalability Across Contexts**: The same underlying principles remain valid across both beginner exercises and advanced problems.\n\n### 6. Disadvantages and Limitations\n- **Dependence on Accurate Assumptions**: When real-world conditions differ sharply from ideal assumptions, standard models require careful adaptation.\n- **Initial Learning Curve**: Applying formal structures rigorously demands initial practice and careful planning.\n\n### 7. Real-Life Applications and Conclusion\nIn academic study, **${cleanTopic}** supports formal proofs, comparative evaluations, and structured problem solving. In everyday technology and industry, similar frameworks power reliable workflows and analytical systems where accuracy is essential. Overall, mastering its definitions, working stages, and trade-offs equips learners to write clear, high-scoring exam answers.`,
      },
    ],
  };

  const marksAnswers = {};
  for (const m of ALL_MARKS) {
    marksAnswers[m] = activeMarks.includes(m) ? allMarksAnswers[m] : [];
  }

  return {
    notes,
    marksAnswers,
    revisionPoints: [
      `Begin every answer on ${cleanTopic} with a clear definition and brief introduction.`,
      `Cover all key topics thoroughly: ${extractedUnits.slice(0, 3).join(", ")}.`,
      `Explain every point in complete sentences and logical paragraphs rather than one-line bullets.`,
      `Include comparison tables, concrete examples, and clear conclusions in long answers.`,
    ],
    questionBank: {
      shortNotes: [
        {
          title: `Short Note on ${primaryFocus}`,
          content: `**${primaryFocus}** forms the conceptual bedrock of **${cleanTopic}**. It establishes the formal definitions, baseline assumptions, and core terminology required to understand advanced ideas accurately.`,
        },
        {
          title: `Short Note on ${secondaryFocus}`,
          content: `**${secondaryFocus}** describes the systematic operational rules through which **${cleanTopic}** converts inputs into reliable outcomes with ordered execution and verification checks.`,
        },
      ],
      definitions: [
        {
          term: cleanTopic,
          definition: `A structured framework in ${levelLabel} that defines clear rules, processes, and relationships for understanding and solving problems in ${primaryFocus} accurately.`,
        },
        {
          term: primaryFocus,
          definition: `The foundational part of ${cleanTopic} responsible for establishing core definitions, constraints, and baseline assumptions prior to detailed processing.`,
        },
      ],
      differences: [
        {
          title: `Comparison: Theoretical Framework vs Practical Implementation in ${cleanTopic}`,
          columns: ["Basis of Comparison", "Theoretical Framework", "Practical Implementation"],
          rows: [
            ["Primary Objective", "Establish formal definitions, laws, and logical validity", "Deliver efficient, reliable solutions to real-world problems"],
            ["Operating Assumptions", "Relies on idealized and well-bounded conditions", "Handles real-world constraints, noise, and edge cases"],
            ["Exam Focus", "Tested through definitions and 2–5 mark explanations", "Evaluated via 10–15 mark case studies and workflows"],
          ],
        },
      ],
      conceptual: [
        {
          question: `Why is complete paragraph-based explanation important for 10 and 15-mark exam answers on ${cleanTopic}?`,
          answer: `Examiners evaluate conceptual depth, logical reasoning, and clarity of expression rather than memorized keywords. Explaining each point in complete paragraphs demonstrates genuine understanding of **${cleanTopic}** and earns full marks.`,
        },
      ],
    },
  };
};

const buildHindiBranch = ({
  cleanTopic,
  levelLabel,
  examLabel,
  primaryFocus,
  secondaryFocus,
  tertiaryFocus,
  activeMarks,
  revisionMode,
}) => {
  const notes = revisionMode
    ? `# ${cleanTopic} — त्वरित पुनरावृत्ति नोट्स (Quick Revision Notes)\n\n## मुख्य परिभाषाएँ एवं परीक्षा बिंदु\n- **${cleanTopic}**: **${levelLabel}** पाठ्यक्रम की एक महत्वपूर्ण अवधारणा (Concept) है, जो **${examLabel}** के लिए सैद्धांतिक नियमों और व्यावहारिक समस्या-समाधान को व्यवस्थित रूप से समझाती है।\n- **${primaryFocus}**: यह किसी भी विषय की मूलभूत शब्दावली, मान्यताओं (Assumptions) और कार्यक्षेत्र की सीमाओं को स्पष्ट करता है।\n- **${secondaryFocus}**: यह दर्शाता है कि इनपुट किस प्रकार चरणबद्ध प्रक्रिया (Step-by-Step Process) और सत्यापन (Verification) से गुजरकर सटीक परिणाम प्रदान करता है।\n`
    : `# ${cleanTopic} — संपूर्ण परीक्षा एवं अध्ययन नोट्स (${examLabel})\n\n## इकाई 1: ${primaryFocus} की अवधारणात्मक नींव\n### 1.1 परिचय एवं औपचारिक परिभाषा\n**${cleanTopic}** **${levelLabel}** के अध्ययन का एक अत्यंत महत्वपूर्ण विषय है क्योंकि यह सैद्धांतिक सिद्धांतों (Theoretical Principles) को वास्तविक जीवन के व्यावहारिक समाधानों से जोड़ता है। औपचारिक रूप से, यह नियमों, सिद्धांतों और विश्लेषणात्मक प्रक्रियाओं की एक सुव्यवस्थित प्रणाली (Systematic Framework) है जो जटिल समस्याओं को समझने, संरचित करने और विश्वसनीय परिणाम प्राप्त करने में सहायता करती है।\n\n### 1.2 प्रमुख विशेषताएँ एवं व्याख्या\n1. **व्यवस्थित विभाजन (Systematic Modularity)**: किसी भी जटिल विषय को एक साथ हल करने के बजाय उसे छोटे, तार्किक भागों में विभाजित किया जाता है। प्रत्येक भाग की स्पष्ट भूमिका होने से अध्ययन और विश्लेषण अत्यंत सरल हो जाता है।\n2. **निश्चित एवं सुसंगत परिणाम (Consistent Results)**: निर्धारित मान्यताओं के अंतर्गत **${primaryFocus}** के नियमों का पालन करने पर प्रत्येक बार सटीक और पूर्वानुमेय परिणाम प्राप्त होते हैं।\n\n## इकाई 2: ${secondaryFocus} की कार्यप्रणाली\n### 2.1 चरणबद्ध कार्य-प्रक्रिया (Working Process)\n1. **इनपुट विश्लेषण एवं सीमा जाँच**: प्रक्रिया के प्रारंभ में सभी आवश्यक मापदंडों और सीमाओं की स्पष्ट पहचान की जाती है ताकि प्रारंभिक त्रुटियों को रोका जा सके।\n2. **मुख्य रूपांतरण एवं प्रसंस्करण (Core Processing)**: इनपुट के व्यवस्थित होने के बाद **${secondaryFocus}** के मुख्य नियम क्रमिक रूप से लागू किए जाते हैं।\n3. **सत्यापन एवं अंतिम परिणाम (Verification & Output)**: अंत में प्राप्त परिणामों की अपेक्षित मानकों के विरुद्ध जाँच की जाती है।\n\n## इकाई 3: ${tertiaryFocus} के अनुप्रयोग एवं मूल्यांकन\n**${cleanTopic}** का सबसे बड़ा लाभ यह है कि यह अनुमान के बजाय पारदर्शी और दोहराए जाने योग्य कार्यप्रणाली प्रदान करता है। इसका उपयोग शैक्षणिक अध्ययन, समस्या-समाधान और व्यावहारिक जीवन में व्यापक रूप से किया जाता है।\n`;

  const allMarksAnswers = {
    "2": [
      {
        question: `${cleanTopic} को परिभाषित कीजिए तथा इसका मुख्य महत्व बताइए।`,
        answer: `**${cleanTopic}** **${levelLabel}** के अंतर्गत एक सुव्यवस्थित सैद्धांतिक और विश्लेषणात्मक प्रणाली (Framework) है, जो निश्चित नियमों और प्रक्रियाओं के माध्यम से किसी विषय के इनपुट को सटीक एवं प्रमाणित परिणाम में बदलती है। इसका मुख्य महत्व स्पष्ट शब्दावली, तार्किक सुसंगतता और **${examLabel}** में प्रश्नों के सटीक समाधान के लिए मजबूत आधार प्रदान करना है।`,
      },
    ],
    "3": [
      {
        question: `${cleanTopic} की प्रमुख विशेषताओं को उपयुक्त उदाहरण सहित समझाइए।`,
        answer: `**${cleanTopic}** **${levelLabel}** का एक महत्वपूर्ण विषय है जो जटिल समस्याओं के तार्किक विश्लेषण में सहायक होता है। इसकी प्रमुख विशेषताएँ निम्नलिखित हैं:\n\n1. **व्यवस्थित विभाजन (Modularity)**: बड़ी समस्याओं को छोटे भागों में बाँटा जाता है ताकि प्रत्येक चरण का स्वतंत्र रूप से अध्ययन किया जा सके।\n2. **सटीकता एवं स्थिरता (Consistency)**: समान परिस्थितियों और मान्यताओं के अंतर्गत इसके सिद्धांत हमेशा विश्वसनीय परिणाम देते हैं।\n3. **व्यावहारिक उपयोगिता**: उदाहरण के लिए, **${primaryFocus}** की प्रक्रिया में प्रारंभिक जाँच को मुख्य चरण से अलग रखने पर त्रुटियों की संभावना काफी कम हो जाती है।`,
      },
    ],
    "5": [
      {
        question: `${cleanTopic} में ${secondaryFocus} की कार्यप्रणाली और महत्व की विवेचना कीजिए।`,
        answer: `**परिचय**: **${cleanTopic}** के अध्ययन में **${secondaryFocus}** सैद्धांतिक परिभाषाओं को एक विश्वसनीय और चरणबद्ध कार्यप्रणाली में बदलने में केंद्रीय भूमिका निभाता है।\n\n**विस्तृत व्याख्या**:\n1. **प्रारंभिक तैयारी**: किसी भी प्रक्रिया के शुरू होने से पहले आवश्यक मापदंडों और सीमाओं को परिभाषित किया जाता है ताकि गलत स्थितियों की तुरंत पहचान हो सके।\n2. **क्रमिक मुख्य प्रसंस्करण (Sequential Processing)**: **${secondaryFocus}** के नियम एक निश्चित क्रम में कार्य करते हैं जहाँ प्रत्येक चरण पिछले चरण पर तार्किक रूप से आधारित होता है।\n3. **सत्यापन एवं त्रुटि नियंत्रण**: प्रक्रिया पूर्ण होने पर अंतिम परिणामों की अपेक्षित मानकों से जाँच की जाती है।\n\n**निष्कर्ष**: अतः सटीक और परीक्षा-उन्मुख उत्तर लिखने के लिए ${secondaryFocus} की स्पष्ट समझ अत्यंत आवश्यक है।`,
      },
    ],
    "10": [
      {
        question: `${cleanTopic} की परिभाषा, विस्तृत कार्यप्रणाली, लाभ, सीमाएँ एवं व्यावहारिक अनुप्रयोगों का वर्णन कीजिए।`,
        answer: `### 1. परिचय\n**${cleanTopic}** **${levelLabel}** पाठ्यक्रम के सबसे महत्वपूर्ण विषयों में से एक है। **${examLabel}** जैसी परीक्षाओं में छात्रों से इसकी परिभाषा के साथ-साथ इसकी आंतरिक कार्यप्रणाली और व्यावहारिक उपयोग की विस्तृत व्याख्या अपेक्षित होती है।\n\n### 2. अर्थ एवं परिभाषा\n**${cleanTopic}** अवधारणाओं, नियमों और विश्लेषणात्मक तकनीकों का एक संगठित ढाँचा (Organized Framework) है जिसका उपयोग जटिल प्रक्रियाओं को समझने और विश्वसनीय परिणाम प्राप्त करने के लिए किया जाता है।\n\n### 3. विस्तृत कार्यप्रणाली\n1. **समस्या पहचान एवं विश्लेषण**: सबसे पहले कार्य का दायरा और आवश्यक नियम स्पष्ट किए जाते हैं।\n2. **संरचनात्मक विभाजन (${primaryFocus})**: जटिल विषयों को छोटे, सुसंगत उप-भागों में विभाजित किया जाता है।\n3. **मुख्य निष्पादन (${secondaryFocus})**: प्रत्येक उप-भाग निर्धारित नियमों के अनुसार कार्य करता है।\n4. **सत्यापन एवं परिणाम निर्माण**: प्राप्त परिणामों को मानकों की कसौटी पर परखा जाता है।\n\n### 4. लाभ एवं सीमाएँ\n- **समय और श्रम की बचत**: सुव्यवस्थित प्रक्रिया के कारण अनावश्यक श्रम कम होता है और कार्य शीघ्र पूरा होता है।\n- **विश्वसनीयता**: मानकीकृत नियमों से परिणामों में एकरूपता बनी रहती है।\n- **सीमाएँ**: यदि प्रारंभिक मान्यताएँ अधूरी हों तो त्रुटियाँ अगले चरणों में बढ़ सकती हैं।\n\n### 5. निष्कर्ष\nनिष्कर्षतः **${cleanTopic}** सैद्धांतिक शुद्धता और व्यावहारिक दक्षता के बीच एक आदर्श संतुलन स्थापित करता है।`,
      },
    ],
    "15": [
      {
        question: `${cleanTopic} पर एक विस्तृत उत्तर लिखिए जिसमें इसकी अवधारणात्मक नींव, वर्गीकरण, कार्यप्रणाली, लाभ, सीमाएँ और वास्तविक जीवन के अनुप्रयोग शामिल हों।`,
        answer: `### 1. व्यापक परिचय\n**${cleanTopic}** **${levelLabel}** अध्ययन में एक आधारभूत स्थान रखता है क्योंकि यह सैद्धांतिक सिद्धांतों को अनुशासित व्यावहारिक समस्या-समाधान से जोड़ता है। **${examLabel}** में पूर्ण अंक प्राप्त करने के लिए इसके अर्थ, संरचनात्मक वर्गीकरण, कार्यप्रणाली, लाभ-हानि और अनुप्रयोगों का गहन विश्लेषण आवश्यक है।\n\n### 2. विस्तृत अर्थ एवं परिभाषा\n**${cleanTopic}** एक सुसंगत कार्यपद्धति और सिद्धांतों का समूह है जो यह निर्धारित करता है कि किसी विषयगत समस्या को किस प्रकार तैयार, विश्लेषित, संसाधित और सत्यापित किया जाए। यह अनौपचारिक अनुमान के स्थान पर तर्कसंगत और प्रमाणित प्रक्रिया को प्राथमिकता देता है।\n\n### 3. मुख्य अवधारणाएँ एवं वर्गीकरण\n1. **आधारभूत स्तर (${primaryFocus})**: यह स्तर आवश्यक परिभाषाओं, सिद्धांतों और सीमा-शर्तों को स्थापित करता है।\n2. **परिचालन स्तर (${secondaryFocus})**: यह स्तर परिभाषाओं को सक्रिय प्रक्रियाओं में बदलता है और विभिन्न घटकों के बीच समन्वय नियंत्रित करता है।\n3. **अनुप्रयोग स्तर (${tertiaryFocus})**: यह स्तर सामान्य सिद्धांतों को वास्तविक परिस्थितियों के अनुरूप ढालकर प्रदर्शन और विश्वसनीयता को बढ़ाता है।\n\n### 4. संपूर्ण कार्यप्रणाली\nइसकी कार्यप्रणाली चार परस्पर जुड़े चरणों में संपन्न होती है: प्रथम, **आवश्यकता और इनपुट निर्धारण**; द्वितीय, **मॉड्यूलर विभाजन** जिससे प्रत्येक उप-समस्या का स्वतंत्र समाधान हो सके; तृतीय, **क्रमिक निष्पादन** जिसमें मुख्य नियमों को सटीकता से लागू किया जाता है; और चतुर्थ, **सत्यापन एवं सुधार** जहाँ परिणामों की गुणवत्ता की जाँच की जाती है।\n\n### 5. लाभ एवं सीमाएँ\nइसके प्रमुख लाभों में स्पष्टता, रखरखाव में आसानी, समय की बचत और विस्तार क्षमता शामिल हैं। दूसरी ओर, इसकी प्रमुख सीमा यह है कि वास्तविक परिस्थितियों के बदल जाने पर सैद्धांतिक मान्यताओं में संशोधन आवश्यक हो जाता है।\n\n### 6. वास्तविक अनुप्रयोग एवं निष्कर्ष\nशैक्षणिक क्षेत्र में यह औपचारिक विश्लेषण और मॉडलिंग में सहायक है, जबकि व्यावहारिक जीवन और उद्योग में यह विश्वसनीय प्रणालियों को शक्ति प्रदान करता है। संक्षेप में, **${cleanTopic}** छात्रों को मजबूत परीक्षा उत्तर लिखने और व्यावहारिक समस्याओं को हल करने की दक्षता प्रदान करता है।`,
      },
    ],
  };

  const marksAnswers = {};
  for (const m of ALL_MARKS) {
    marksAnswers[m] = activeMarks.includes(m) ? allMarksAnswers[m] : [];
  }

  return {
    notes,
    marksAnswers,
    revisionPoints: [
      `प्रत्येक उत्तर की शुरुआत ${cleanTopic} की स्पष्ट और सटीक परिभाषा से करें।`,
      `मुख्य विषयों (${primaryFocus}, ${secondaryFocus}) को क्रमबद्ध रूप से लिखें।`,
      `प्रत्येक बिंदु को केवल एक पंक्ति के बजाय पूर्ण वाक्यों और अनुच्छेदों में समझाएँ।`,
      `दीर्घ उत्तरीय प्रश्नों में तुलना तालिका, उदाहरण और उपयुक्त निष्कर्ष अवश्य शामिल करें।`,
    ],
    questionBank: {
      shortNotes: [
        {
          title: `${primaryFocus} पर संक्षिप्त टिप्पणी`,
          content: `**${primaryFocus}** **${cleanTopic}** की वैचारिक आधारशिला है। यह आवश्यक परिभाषाएँ, मूलभूत मान्यताएँ और तकनीकी शब्दावली प्रदान करता है।`,
        },
      ],
      definitions: [
        {
          term: cleanTopic,
          definition: `${levelLabel} में एक सुव्यवस्थित प्रणाली, जो ${primaryFocus} से संबंधित समस्याओं को सटीकता और निरंतरता के साथ हल करने के नियम निर्धारित करती है।`,
        },
      ],
      differences: [
        {
          title: `तुलना: सैद्धांतिक ढाँचा बनाम व्यावहारिक कार्यान्वयन (${cleanTopic})`,
          columns: ["तुलना का आधार", "सैद्धांतिक ढाँचा (Theoretical)", "व्यावहारिक कार्यान्वयन (Practical)"],
          rows: [
            ["मुख्य उद्देश्य", "औपचारिक परिभाषाएँ एवं नियम स्थापित करना", "वास्तविक समस्याओं का कुशल समाधान प्रदान करना"],
            ["मान्यताएँ", "आदर्श एवं सीमित परिस्थितियों पर आधारित", "वास्तविक सीमाओं एवं अपवादों को संभालता है"],
            ["परीक्षा महत्व", "2 से 5 अंकों के प्रश्नों में प्रमुख", "10 से 15 अंकों के विस्तृत प्रश्नों में प्रमुख"],
          ],
        },
      ],
      conceptual: [
        {
          question: `${cleanTopic} के 10 और 15 अंकों के उत्तरों में पूर्ण अनुच्छेद-आधारित व्याख्या क्यों आवश्यक है?`,
          answer: `परीक्षक केवल रटे हुए शब्दों के बजाय अवधारणात्मक गहराई, तार्किक जुड़ाव और स्पष्ट अभिव्यक्ति का मूल्यांकन करते हैं। प्रत्येक बिंदु को पूर्ण वाक्यों और उदाहरणों के साथ समझाने से विषय पर वास्तविक पकड़ सिद्ध होती है।`,
        },
      ],
    },
  };
};

const buildHinglishBranch = ({
  cleanTopic,
  levelLabel,
  examLabel,
  primaryFocus,
  secondaryFocus,
  tertiaryFocus,
  activeMarks,
  revisionMode,
}) => {
  const notes = revisionMode
    ? `# ${cleanTopic} — Quick Revision Notes (Hinglish)\n\n## Key Definitions & Exam Points\n- **${cleanTopic}**: Yeh **${levelLabel}** syllabus ka ek core topic hai jo **${examLabel}** mein theory aur practical problem-solving ko systematic tarike se explain karta hai.\n- **${primaryFocus}**: Ismein basic terminology, assumptions aur operational boundaries define ki jaati hain.\n- **${secondaryFocus}**: Yeh batata hai ki input data step-by-step processing aur verification ke through accurate output kaise deta hai.\n`
    : `# ${cleanTopic} — Complete Exam & Study Notes (${examLabel})\n\n## Unit 1: Conceptual Foundations of ${primaryFocus}\n### 1.1 Introduction aur Formal Definition\n**${cleanTopic}** **${levelLabel}** curriculum ka ek bahut hi important part hai kyunki yeh theoretical concepts ko real-world applications se connect karta hai. Simple words mein, yeh ek organized framework hai jo rules aur structured procedures ke through complex inputs ko analyze karke reliable output generate karne mein help karta hai.\n\n### 1.2 Key Characteristics\n1. **Systematic Modularity**: Kisi bhi complex problem ko ek saath handle karne ke bajay use chhote, logical parts mein divide kiya jaata hai. Isse study aur analysis kaafi easy aur error-free ho jaati hai.\n2. **Predictable Consistency**: Agar standard assumptions follow ki jaayein, toh **${primaryFocus}** ke core rules har baar consistent aur verifiable results dete hain.\n\n## Unit 2: Working Mechanism of ${secondaryFocus}\n### 2.1 Step-by-Step Process\n1. **Input Analysis aur Validation**: Sabse pehle required parameters aur constraints check kiye jaate hain taaki invalid conditions start mein hi detect ho sakein.\n2. **Core Processing**: Inputs ready hone ke baad **${secondaryFocus}** ke main rules sequentially apply hote hain.\n3. **Verification aur Output**: Final step mein output ko expected standards ke against verify kiya jaata hai.\n\n## Unit 3: Applications aur Evaluation (${tertiaryFocus})\n**${cleanTopic}** ka sabse bada advantage yeh hai ki yeh guesswork ko replace karke transparent aur repeatable methodology deta hai, jo school/college exams aur real-world systems dono mein helpful hai.\n`;

  const allMarksAnswers = {
    "2": [
      {
        question: `${cleanTopic} ko define kijiye aur iska main objective batayein.`,
        answer: `**${cleanTopic}** **${levelLabel}** ke andar ek structured conceptual framework hai jo defined rules aur analytical steps ke through inputs ko accurate aur verifiable output mein convert karta hai. Iska primary objective clear terminology, logical consistency aur **${examLabel}** ke theoretical wa practical problems ke liye strong base provide karna hai.`,
      },
    ],
    "3": [
      {
        question: `${cleanTopic} ki main characteristics ko ek example ke saath explain kijiye.`,
        answer: `**${cleanTopic}** **${levelLabel}** ka ek essential topic hai jo structured analysis mein help karta hai. Iske main features yeh hain:\n\n1. **Systematic Modularity**: Complex problems ko chhote manageable units mein break kiya jaata hai taaki har stage ko independently verify kiya ja sake.\n2. **Consistent Output**: Proper assumptions follow karne par iske principles har case mein predictable aur logical results dete hain.\n3. **Practical Example**: Jaise **${primaryFocus}** workflow mein input validation ko core processing se alag rakhne par errors avoid hote hain.`,
      },
    ],
    "5": [
      {
        question: `${cleanTopic} mein ${secondaryFocus} ke working principles aur importance ko discuss kijiye.`,
        answer: `**Introduction**: **${cleanTopic}** ki study mein **${secondaryFocus}** definitions ko ek reliable step-by-step process mein convert karne ka kaam karta hai.\n\n**Detailed Explanation**:\n1. **Structured Input Preparation**: Processing start hone se pehle parameters aur boundary constraints clearly define kiye jaate hain taaki invalid inputs turant pakde ja sakein.\n2. **Sequential Core Processing**: **${secondaryFocus}** ke rules ek ordered sequence mein execute hote hain jahan har step pichle state par logically depend karta hai.\n3. **Verification aur Error Control**: Processing ke baad output ko expected criteria ke saath match karke accuracy confirm ki jaati hai.\n\n**Conclusion**: Isliye high-scoring aur accurate exam answers likhne ke liye ${secondaryFocus} ko samajhna bahut zaroori hai.`,
      },
    ],
    "10": [
      {
        question: `${cleanTopic} ko detail mein explain kijiye—definition, working process, advantages, limitations aur applications ke saath.`,
        answer: `### 1. Introduction\n**${cleanTopic}** **${levelLabel}** syllabus ke sabse important foundational topics mein se ek hai. **${examLabel}** mein students se sirf short definition nahi balki iske working mechanism aur practical applications ki complete explanation expect ki jaati hai.\n\n### 2. Meaning & Definition\n**${cleanTopic}** ek organized framework hai jo concepts, rules aur analytical techniques ko combine karke complex behavior ko explain karta hai aur inputs se dependable result nikalta hai.\n\n### 3. Detailed Working Process\n1. **Problem Identification**: Task ka scope aur constraints clearly define kiye jaate hain.\n2. **Structural Decomposition (${primaryFocus})**: Badi problem ko chhote logical parts mein divide kiya jaata hai.\n3. **Core Execution (${secondaryFocus})**: Har part defined rules ke according execute hota hai.\n4. **Validation & Output**: Final output ko expected standards ke against verify kiya jaata hai.\n\n### 4. Advantages & Limitations\n- **Time aur Effort Saving**: Systematic workflow hone ki wajah se manual effort kam hota hai aur kaam fast complete hota hai.\n- **High Reliability**: Standardized rules ke kaaran har baar consistent result milta hai.\n- **Limitations**: Agar initial assumptions galat hon toh errors aage propagate ho sakte hain.\n\n### 5. Conclusion\nOverall, **${cleanTopic}** theoretical clarity aur practical efficiency ke beech ek strong balance create karta hai.`,
      },
    ],
    "15": [
      {
        question: `${cleanTopic} par ek comprehensive exam answer likhiye jismein foundations, classifications, working mechanism, advantages, limitations aur real-life applications covered hon.`,
        answer: `### 1. Comprehensive Introduction\n**${cleanTopic}** **${levelLabel}** curriculum mein ek central position rakhta hai kyunki yeh abstract theory ko disciplined real-world problem solving se jodta hai. **${examLabel}** mein ek complete 15-mark answer likhne ke liye iske concepts, classifications, working, trade-offs aur real applications sabko detail mein explain karna zaroori hai.\n\n### 2. Detailed Meaning & Definition\n**${cleanTopic}** ek structured methodology aur principles ka set hai jo decide karta hai ki domain problems ko kaise formulate, analyze, process aur validate kiya jaaye. Yeh random guesswork ko replace karke logical aur reproducible reasoning provide karta hai.\n\n### 3. Core Layers / Classifications\n1. **Foundational Layer (${primaryFocus})**: Ismein core definitions, axioms aur boundary conditions define hoti hain.\n2. **Operational Layer (${secondaryFocus})**: Yeh static definitions ko dynamic workflow mein convert karta hai aur component interactions ko manage karta hai.\n3. **Application Layer (${tertiaryFocus})**: Yeh general theory ko real-world constraints ke according optimize karta hai.\n\n### 4. Complete Working Mechanism\nIske working mein chaar main phases hote hain: sabse pehle **Requirement & Input Formulation**, phir **Modular Decomposition** taaki har sub-problem cleanly solve ho sake, uske baad **Systematic Execution** jahan core rules step by step apply hote hain, aur aakhir mein **Verification & Refinement** jisse edge cases check hote hain.\n\n### 5. Advantages & Limitations\nMain advantages mein clarity, easy maintainability, time optimization aur scalability shamil hain. Limitations ki baat karein toh agar real-world conditions assumptions se kaafi alag hon toh model adjust karna padta hai.\n\n### 6. Real-Life Applications & Conclusion\nAcademic study mein yeh modeling aur comparative evaluation mein help karta hai, jabki real life mein reliable systems aur workflows is par depend karte hain. Is tarah **${cleanTopic}** exam writing aur practical understanding dono ke liye ek essential topic hai.`,
      },
    ],
  };

  const marksAnswers = {};
  for (const m of ALL_MARKS) {
    marksAnswers[m] = activeMarks.includes(m) ? allMarksAnswers[m] : [];
  }

  return {
    notes,
    marksAnswers,
    revisionPoints: [
      `Har answer ki shuruwat ${cleanTopic} ki clear definition aur short introduction se karein.`,
      `Syllabus ke saare main topics (${primaryFocus}, ${secondaryFocus}) ko logically cover karein.`,
      `One-line bullets ke bajay har point ko complete sentences aur paragraphs mein explain karein.`,
      `Long answers mein comparison table, real example aur strong conclusion zaroor add karein.`,
    ],
    questionBank: {
      shortNotes: [
        {
          title: `Short Note on ${primaryFocus}`,
          content: `**${primaryFocus}** **${cleanTopic}** ka base form karta hai. Ismein formal definitions, assumptions aur core terminology hoti hai jo aage ke concepts ko samajhne ke liye zaroori hai.`,
        },
      ],
      definitions: [
        {
          term: cleanTopic,
          definition: `${levelLabel} mein ek structured framework jo ${primaryFocus} se jude problems ko accurately aur consistently solve karne ke rules define karta hai.`,
        },
      ],
      differences: [
        {
          title: `Comparison: Theoretical Framework vs Practical Implementation (${cleanTopic})`,
          columns: ["Basis", "Theoretical Framework", "Practical Implementation"],
          rows: [
            ["Main Goal", "Formal definitions aur logical validity banana", "Real-world problems ko efficiently solve karna"],
            ["Assumptions", "Idealized conditions par based", "Real-world constraints aur edge cases handle karta hai"],
            ["Exam Focus", "2–5 marks conceptual questions", "10–15 marks case studies aur workflows"],
          ],
        },
      ],
      conceptual: [
        {
          question: `${cleanTopic} ke long answers mein paragraph-style explanation kyun zaroori hoti hai?`,
          answer: `Examiners sirf keywords nahi balki conceptual clarity aur logical flow check karte hain. Har point ko full sentences aur example ke saath explain karne se subject ki genuine understanding dikhti hai.`,
        },
      ],
    },
  };
};

export const buildDemoNotes = ({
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
  const cleanTopic = String(topic || "Study Topic").trim();
  const levelLabel = classLevel?.trim() || "All Levels";
  const examLabel = examType?.trim() || "Standard Examination";
  const activeMarks =
    Array.isArray(marksFormats) && marksFormats.length > 0 ? marksFormats : ALL_MARKS;
  const extractedUnits = extractTopicsFromMaterial(studyMaterial, cleanTopic);
  const primaryFocus = extractedUnits[0] || cleanTopic;
  const secondaryFocus = extractedUnits[1] || `Core Principles and Working of ${cleanTopic}`;
  const tertiaryFocus = extractedUnits[2] || `Applications and Evaluation of ${cleanTopic}`;

  const resolvedLanguage = resolveTargetLanguage(
    language,
    `${cleanTopic} ${String(studyMaterial || "").slice(0, 400)}`
  );

  const ctx = {
    cleanTopic,
    levelLabel,
    examLabel,
    studyMaterial,
    extractedUnits,
    primaryFocus,
    secondaryFocus,
    tertiaryFocus,
    activeMarks,
    revisionMode,
  };

  let activeBranch;
  if (resolvedLanguage === "hindi") {
    activeBranch = buildHindiBranch(ctx);
  } else if (resolvedLanguage === "hinglish") {
    activeBranch = buildHinglishBranch(ctx);
  } else {
    activeBranch = buildEnglishBranch(ctx);
  }

  const diagramData = includeDiagram
    ? `graph TD\nA[Topic: ${cleanTopic.replace(/["[\]]/g, "")}] --> B[Foundations]\nB --> C[Core Working]\nC --> D[Verification]\nD --> E[Applications]`
    : "";

  const diagramExplanation = includeDiagram
    ? resolvedLanguage === "hindi"
      ? `यह फ्लोचार्ट ${cleanTopic} की क्रमिक शैक्षणिक संरचना को दर्शाता है—आधारभूत परिभाषाओं से प्रारंभ होकर मुख्य कार्यप्रणाली, सत्यापन चरण और परीक्षा अनुप्रयोगों तक।`
      : resolvedLanguage === "hinglish"
      ? `Yeh flowchart ${cleanTopic} ka step-by-step flow dikhata hai—foundations se start hokar core working, verification aur exam applications tak.`
      : `The flowchart illustrates the logical progression of ${cleanTopic}: beginning with foundational definitions, advancing through core working and verification stages, and concluding with practical and examination applications.`
    : "";

  const charts = includeChart
    ? [
        {
          type: "bar",
          title: `${cleanTopic} — Exam Marks Weightage Guide`,
          data: [
            { name: "2 Marks", value: 10 },
            { name: "3 Marks", value: 15 },
            { name: "5 Marks", value: 25 },
            { name: "10 Marks", value: 25 },
            { name: "15 Marks", value: 25 },
          ],
        },
      ]
    : [];

  return {
    language: resolvedLanguage,
    subTopics: {
      "⭐": [`Definitions & Core Terminology of ${cleanTopic}`, primaryFocus],
      "⭐⭐": [secondaryFocus, "Comparative Analysis & Key Characteristics"],
      "⭐⭐⭐": [tertiaryFocus, `High-Yield ${examLabel} Long-Answer Applications`],
    },
    importance: "⭐⭐⭐",
    notes: activeBranch.notes,
    marksAnswers: activeBranch.marksAnswers,
    questionBank: activeBranch.questionBank,
    revisionPoints: activeBranch.revisionPoints,
    questions: {
      short: (activeBranch.marksAnswers["2"] || []).map((q) => q.question),
      long: [
        activeBranch.marksAnswers["10"]?.[0]?.question,
        activeBranch.marksAnswers["15"]?.[0]?.question,
      ].filter(Boolean),
      diagram: `Draw a neat, labeled flowchart representing the workflow of ${cleanTopic} and explain each stage in complete sentences.`,
    },
    diagram: {
      type: "flowchart",
      data: diagramData,
      explanation: diagramExplanation,
    },
    charts,
    isDemo: true,
  };
};

export const generateNotesContent = async (prompt, options = {}) => {
  const resolvedLanguage = resolveTargetLanguage(
    options.language,
    `${options.topic || ""} ${String(options.studyMaterial || "").slice(0, 400)}`
  );

  if (!isGeminiConfigured()) {
    return buildDemoNotes({ ...options, language: resolvedLanguage });
  }

  const modelsToTry = [
    DEFAULT_MODEL,
    "gemini-3-flash-preview",
    "gemini-flash-lite-latest",
    "gemini-3.5-flash-lite",
  ].filter((v, i, arr) => v && arr.indexOf(v) === i);

  let lastError = null;

  for (const model of modelsToTry) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`;
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        signal: AbortSignal.timeout(25000),
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: prompt }],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.4,
            maxOutputTokens: 16384,
          },
        }),
      });

      if (!response.ok) {
        const errText = await response.text();
        lastError = new Error(`Gemini (${model}) error ${response.status}: ${errText}`);
        console.warn(lastError.message);
        continue;
      }

      const data = await response.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) {
        lastError = new Error(`No text returned from Gemini (${model})`);
        console.warn(lastError.message);
        continue;
      }

      const parsed = extractJsonFromText(text);
      return {
        ...normalizeNotesPayload(parsed, { ...options, language: resolvedLanguage }),
        isDemo: false,
      };
    } catch (error) {
      lastError = error;
      console.warn(`Gemini (${model}) attempt failed:`, error.message);
    }
  }

  console.error("Gemini API error:", lastError?.message);
  throw new Error(lastError?.message || "Gemini API fetch failed");
};

export const generateGeminiResponse = async (prompt, options = {}) => {
  return generateNotesContent(prompt, options);
};
