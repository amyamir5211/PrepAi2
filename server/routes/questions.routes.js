const express = require('express');
const router = express.Router();
const multer = require('multer');
const pdfParse = require('pdf-parse');
const { generateQuestions, evaluateAnswer, extractAnswerText } = require('../services/ai.service');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const upload = multer({ storage: multer.memoryStorage() });

router.post('/generate', async (req, res) => {
    try {
        const { noteId, userId, numQuestions, difficulty, examMode, questionType } = req.body;
        
        const note = await prisma.note.findUnique({ where: { id: noteId } });
        if (!note) return res.status(404).json({ error: "Note not found" });

        const createdSuite = await prisma.questionSuite.create({
            data: { noteId, userId, examMode: examMode || 'General' }
        });

        // Adaptive Learning: Find weak topics
        let pastAttempts = await prisma.attempt.findMany({
            where: { userId },
            include: { question: true }
        });
        
        let topicStats = {};
        pastAttempts.forEach(a => {
            const t = a.question.topic;
            if (!topicStats[t]) topicStats[t] = { correct: 0, total: 0 };
            topicStats[t].total++;
            if (a.isCorrect) topicStats[t].correct++;
        });
        const weakTopics = Object.keys(topicStats).filter(t => (topicStats[t].correct / topicStats[t].total) < 0.6);
        let adaptivePrompt = "";
        if (weakTopics.length > 0) {
            adaptivePrompt = `\nCRITICAL ADAPTIVE FEEDBACK: The student struggles with the following topics: [${weakTopics.join(', ')}]. You MUST include questions focusing heavily on these specific areas to help them improve.`;
        }

        const topics = note.topics ? JSON.parse(note.topics) : ["General"];
        const output = await generateQuestions(topics, note.contentRaw + adaptivePrompt, parseInt(numQuestions) || 3, difficulty || 'MEDIUM', questionType || 'MCQ', examMode || 'General');
        
        const questions = [];
        for (const q of output) {
            questions.push(await prisma.question.create({
                data: {
                    suiteId: createdSuite.id,
                    type: questionType || 'MCQ',
                    difficulty: difficulty || 'MEDIUM',
                    topic: q.topic || "General",
                    content: q.content,
                    options: q.options ? JSON.stringify(q.options) : null,
                    correctAnswer: q.correctAnswer,
                    explanation: q.explanation || ""
                }
            }));
        }

        res.json({ suite: createdSuite, questions });
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

router.get('/suite/:suiteId', async (req, res) => {
    try {
        const suite = await prisma.questionSuite.findUnique({ where: { id: req.params.suiteId } });
        if (!suite) return res.status(404).json({ error: "Suite not found" });

        const questions = await prisma.question.findMany({
            where: { suiteId: req.params.suiteId },
            orderBy: { id: 'asc' }
        });
        
        res.json({ suite, questions });
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

router.post('/evaluate', upload.single('document'), async (req, res) => {
    try {
        const { questionId, userId } = req.body;
        let { answerGiven, timeTaken, isReattempt } = req.body;
        
        if (req.file) {
            let fileContent;
            if (req.file.mimetype === 'application/pdf') {
                const pdfData = await pdfParse(req.file.buffer);
                fileContent = pdfData.text;
            } else {
                fileContent = [
                    { type: "text", text: "Transcribe the answer." },
                    { type: "image_url", image_url: { url: `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}` } }
                ];
            }
            const ocrText = await extractAnswerText(fileContent);
            answerGiven = ocrText;
        }

        const question = await prisma.question.findUnique({ where: { id: questionId } });
        if (!question) return res.status(404).json({ error: "Question not found" });
        
        let evaluationFeedback;
        let isCorrect = false;
        let score = 0;

        if (question.type === 'MCQ') {
            const normGiven = answerGiven.trim().toLowerCase();
            const normCorrect = question.correctAnswer.trim().toLowerCase();
            
            isCorrect = false;
            
            // Check if AI generated a single letter "b"
            if (normCorrect.length === 1 && ['a', 'b', 'c', 'd'].includes(normCorrect) && question.options) {
                let optionsArr = [];
                try { optionsArr = JSON.parse(question.options); } catch(e){}
                const indexMap = { 'a': 0, 'b': 1, 'c': 2, 'd': 3 };
                const expectedIdx = indexMap[normCorrect];
                if (optionsArr[expectedIdx]) {
                    const mappedCorrectText = optionsArr[expectedIdx].trim().toLowerCase();
                    isCorrect = (normGiven === mappedCorrectText) || mappedCorrectText.startsWith(normGiven) || normGiven.startsWith(mappedCorrectText);
                }
            }
            
            if (!isCorrect) {
                // Check exact match, or if one starts with the other (e.g. "C) Embedding" starts with "C")
                isCorrect = (normGiven === normCorrect) || 
                            normGiven.startsWith(normCorrect) || 
                            normGiven.startsWith(normCorrect + ')') ||
                            normCorrect.startsWith(normGiven);
            }
            
            let correctAnswerLabel = question.correctAnswer;
            if (question.options) {
                try {
                    const optionsArr = JSON.parse(question.options);
                    let correctIdx = -1;
                    if (normCorrect.length === 1 && ['a', 'b', 'c', 'd'].includes(normCorrect)) {
                        correctIdx = { 'a': 0, 'b': 1, 'c': 2, 'd': 3 }[normCorrect];
                    } else {
                        correctIdx = optionsArr.findIndex(opt => {
                            const normO = opt.trim().toLowerCase();
                            return normO === normCorrect || normO.startsWith(normCorrect) || normCorrect.startsWith(normO);
                        });
                    }
                    if (correctIdx !== -1) {
                        correctAnswerLabel = `Option ${correctIdx + 1}`;
                    }
                } catch(e){}
            }
                        
            score = isCorrect ? 25 : 0; // max 25 for parity
            const explanationText = question.explanation ? ` ${question.explanation}` : '';
            evaluationFeedback = { 
                totalScore: score, 
                positiveFeedback: isCorrect 
                    ? `Correct!${explanationText}` 
                    : `Incorrect. The right answer is ${correctAnswerLabel}.${explanationText}`,
                isMCQResult: true
            };
        } else {
            evaluationFeedback = await evaluateAnswer(question, answerGiven, question.difficulty);
            score = evaluationFeedback.totalScore || 0;
            isCorrect = score > 15; // arbitrary pass threshold
        }

        let attempt = null;
        if (isReattempt !== 'true' && isReattempt !== true) {
            attempt = await prisma.attempt.create({
                data: {
                    questionId,
                    userId,
                    answerGiven,
                    isCorrect,
                    score,
                    timeTaken: timeTaken ? parseInt(timeTaken) : null,
                    feedback: JSON.stringify(evaluationFeedback)
                }
            });
        }

        res.json({ attempt, feedback: evaluationFeedback, extractedText: req.file ? answerGiven : undefined });
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

router.get('/analytics/:userId', async (req, res) => {
    try {
        const attempts = await prisma.attempt.findMany({
            where: { userId: req.params.userId },
            include: { question: { include: { suite: true } } },
            orderBy: { createdAt: 'asc' }
        });
        res.json(attempts);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

module.exports = router;
