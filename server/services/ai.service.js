const OpenAI = require('openai');
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const DEFAULT_MODEL = 'gpt-4o';

async function extractTextAndTopics(rawText) {
    const prompt = `Extract the key educational topics, Key concepts, Important keywords, Definitions, and Formulas from the following text and clean it up.
Infer the overarching academic subject (e.g., Mathematics, Computer Science, Biology, History) this text belongs to.
Return valid JSON with three keys: "cleanText" (formatted text), "topics" (array of strings covering all extracted topics/concepts), and "subject" (a single string representing the academic subject).`;

    const userMessageContent = Array.isArray(rawText) ? rawText : `Text:\n${rawText}`;

    const response = await openai.chat.completions.create({
        model: DEFAULT_MODEL,
        messages: [
            { role: "system", content: prompt },
            { role: "user", content: userMessageContent }
        ],
        response_format: { type: "json_object" }
    });
    return JSON.parse(response.choices[0].message.content);
}

async function generateQuestions(topics, text, numQuestions, diff, type, examMode = "General") {
    let wordLimitInstruction = "";
    if (type === 'SHORT') {
        wordLimitInstruction = "CRITICAL: Explicitly append '[Word limit: ~50-100 words]' at the very end of the 'content' field for each question.";
    } else if (type === 'LONG') {
        wordLimitInstruction = "CRITICAL: Explicitly append '[Word limit: ~200-300 words]' at the very end of the 'content' field for each question.";
    }

    let diffInstruction = "";
    if (diff === 'EASY') {
        diffInstruction = "DIFFICULTY [EASY]: Ask direct, fundamental questions testing basic factual recall and simple definitions.";
    } else if (diff === 'MEDIUM') {
        diffInstruction = "DIFFICULTY [MEDIUM]: Ask conceptual questions that require the student to apply knowledge, interpret information, or connect concepts.";
    } else if (diff === 'HARD') {
        diffInstruction = "DIFFICULTY [HARD]: Ask highly complex, multi-layered questions (such as assertion/reasoning, complex logical synthesis, or deep conceptual scenarios). Make the distractors (wrong options) extremely plausible and analytically rigorous.";
    }

    let examModeInstruction = "";
    if (examMode === 'UPSC') {
        examModeInstruction = `\nCRITICAL EXAM MODE [UPSC]: You MUST format the questions exactly like the UPSC Civil Services Examination. Use complex multi-statement structures (e.g., "Consider the following statements... Which of the statements given above is/are correct?"). Use sophisticated academic language typical of UPSC papers.`;
    } else if (examMode === 'JEE') {
        examModeInstruction = `\nCRITICAL EXAM MODE [JEE]: You MUST format the questions exactly like the Joint Entrance Examination (JEE). Focus heavily on deep analytical derivations, multi-step problem solving, and numeric/conceptual synthesis.`;
    } else if (examMode && examMode !== 'General') {
        examModeInstruction = `\nCRITICAL EXAM MODE [${examMode}]: You MUST format and structure the questions EXACTLY like a real ${examMode} examination. Use the precise language, pedagogical complexity, and structural nuances typical of past ${examMode} papers.`;
    }

    const prompt = `You are an expert exam setter. Using the provided Text as the foundational syllabus, generate ${numQuestions} questions of type ${type}.
${diffInstruction}${examModeInstruction}
${wordLimitInstruction}
CRITICAL KNOWLEDGE BOUNDARY: The provided Text is purely a scoping mechanism to identify the topics to test. If the difficulty is HARD, UPSC, or JEE, you MUST leverage your vast external expert knowledge to formulate highly advanced questions exploring deep interrelated theories covering these topics, expanding well beyond the superficial facts written in the text. Do NOT bound your correct answers to only what is literally stated in the provided text.
IMPORTANT: Phrase all questions and explanations naturally as standalone, universal exam content. Do NOT use phrases like "According to the text", "The text states", or "As described in the text".
CRITICAL for MCQs: Randomly distribute the correct answer's position so that A, B, C, and D are equally likely to be the correct answer. Do not always make A or C the correct answer.
CRITICAL for MCQs: The 'correctAnswer' field MUST contain the EXACT, FULL text of the correct option from the 'options' array. Do not simply put "A", "B", "C", or "D".
CRITICAL for MCQs: The 'explanation' field MUST explicitly include why the correct answer is right AND why each of the other options is incorrect.

Return a strict JSON object with a "questions" key containing an array of objects.
For MCQ (4 options, 1 correct): 
{ "questions": [{ "topic": "str", "content": "Question text...", "options": ["First option text", "Second option text", "Third option text", "Fourth option text"], "correctAnswer": "First option text", "explanation": "Why correct" }] }
For SHORT or LONG:
{ "questions": [{ "topic": "str", "content": "Question text...", "correctAnswer": "Model answer points...", "explanation": "Marking scheme" }] }`;

    const response = await openai.chat.completions.create({
        model: DEFAULT_MODEL,
        messages: [
            { role: "system", content: prompt },
            { role: "user", content: `Text: ${text}\nTopics: ${topics.join(', ')}` }
        ],
        response_format: { type: "json_object" }
    });
    
    // Fallback parsing just in case
    let content = response.choices[0].message.content;
    const data = JSON.parse(content);
    return data.questions ? data.questions : data;
}

async function evaluateAnswer(question, answerGiven, difficulty) {
    const prompt = `Evaluate the student's answer based on difficulty: ${difficulty}
EASY Focus: Gracious marking, reward partial, encourage.
MEDIUM Focus: Balanced, require correct concepts.
HARD Focus: Strict, penalize missing keywords.

CRITICAL: Provide feedback and explanations as objective factual statements. Evaluate each answer carefully. Detail exactly what the expected answer is, directly compare it to what the user's answer is, and then thoroughly examine and assign marks based on the difficulty guidelines.

Return strict JSON:
{
  "totalScore": 7,
  "expectedVsUserAnalysis": "Detailed breakdown comparing the model expected response vs what the user actually wrote...",
  "components": {
     "accuracy": 2,
     "structure": 1,
     "clarity": 1,
     "keywordCoverage": 2,
     "depth": 1
  },
  "strengths": ["...", "..."],
  "weaknesses": ["..."],
  "missingKeywords": ["..."],
  "improvementSuggestions": ["..."],
  "positiveFeedback": "Constructive Summary",
  "modelAnswer": "Provide the ideal, perfectly structured answer covering all required points."
} Note: Score per component is 0-5. Total score max 25.`;

    const userMessageContent = `Question: ${question.content}
Difficulty: ${difficulty}
Student Answer: ${answerGiven}
Ideal Answer / Reference: ${question.correctAnswer}`;

    const response = await openai.chat.completions.create({
        model: DEFAULT_MODEL,
        messages: [
            { role: "system", content: prompt },
            { role: "user", content: userMessageContent }
        ],
        response_format: { type: "json_object" }
    });
    return JSON.parse(response.choices[0].message.content);
}

async function extractAnswerText(rawContent) {
    const prompt = `Extract the handwritten or printed answer from the following document. Return strictly the transcribed text without any conversational preamble.`;
    
    const response = await openai.chat.completions.create({
        model: DEFAULT_MODEL,
        messages: [
            { role: "system", content: prompt },
            { role: "user", content: rawContent }
        ]
    });
    return response.choices[0].message.content;
}

async function generateGuideNote(query) {
    const prompt = `You are a world-class academic tutor. The user is asking you to teach them about a specific topic: "${query}".
Write a comprehensive, engaging, and detailed study guide about this topic. Use extensively rich Markdown formatting (headers, bullet points, bolding, italics).
Include clear explanations, real-world examples, step-by-step breakdowns, and analogies if necessary.
You MUST also infer the overarching academic Subject this topic belongs to.
You MUST also extract an array of Key Topics discussed in your guide.
Return strict JSON with exactly three keys: "content" (the markdown string), "topics" (array of strings), and "subject" (a single string representing the subject).`;
    
    const response = await openai.chat.completions.create({
        model: DEFAULT_MODEL,
        messages: [{ role: "system", content: prompt }],
        response_format: { type: "json_object" }
    });
    return JSON.parse(response.choices[0].message.content);
}

async function generateFollowUpNote(existingContent, query) {
    const prompt = `You are a world-class academic tutor. You previously helped the user with the following study guide:
---
${existingContent}
---
The user has a follow-up question: "${query}"

Write a detailed, engaging answer using Markdown formatting. Your output will be directly appended to the bottom of their study guide, so please format it properly with a heading like "### Follow-up: [User's Question]" followed by your explanation.
Return strictly the raw markdown text. Do NOT wrap it in a JSON object.`;

    const response = await openai.chat.completions.create({
        model: DEFAULT_MODEL,
        messages: [{ role: "system", content: prompt }]
    });
    return response.choices[0].message.content;
}

module.exports = { extractTextAndTopics, generateQuestions, evaluateAnswer, extractAnswerText, generateGuideNote, generateFollowUpNote };
