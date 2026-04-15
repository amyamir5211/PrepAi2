const express = require('express');
const router = express.Router();
const multer = require('multer');
const { extractTextAndTopics, generateGuideNote, generateFollowUpNote } = require('../services/ai.service');
const pdfParse = require('pdf-parse');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const upload = multer({ storage: multer.memoryStorage() });

router.post('/ask', async (req, res) => {
    try {
        const { userId, query } = req.body;
        
        const aiOutput = await generateGuideNote(query);
        
        const note = await prisma.note.create({
            data: {
                userId,
                title: query,
                contentRaw: aiOutput.content,
                topics: JSON.stringify(aiOutput.topics),
                subject: aiOutput.subject || "General"
            }
        });
        
        res.json({ note });
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

router.post('/followup', async (req, res) => {
    try {
        const { noteId, query } = req.body;
        
        const existingNote = await prisma.note.findUnique({ where: { id: noteId } });
        if (!existingNote) return res.status(404).json({ error: "Note not found" });

        const followUpMarkdown = await generateFollowUpNote(existingNote.contentRaw, query);
        const updatedContent = existingNote.contentRaw + "\n\n" + followUpMarkdown;

        const note = await prisma.note.update({
            where: { id: noteId },
            data: { contentRaw: updatedContent }
        });
        
        res.json({ note });
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

router.post('/', upload.single('document'), async (req, res) => {
    try {
        const { userId, title, rawText } = req.body;
        
        let messagesArray = null;
        if (req.file) {
            if (req.file.mimetype === 'application/pdf') {
                const pdfData = await pdfParse(req.file.buffer);
                messagesArray = pdfData.text;
            } else {
                messagesArray = [
                    { type: "text", text: "Extract key topics and text from the attached document." },
                    {
                        type: "image_url",
                        image_url: {
                            url: `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`
                        }
                    }
                ];
            }
        }
        
        const inputContent = messagesArray ? messagesArray : rawText;

        const aiOutput = await extractTextAndTopics(inputContent);
        
        const note = await prisma.note.create({
            data: {
                userId,
                title: title || "Untitled Note",
                contentRaw: aiOutput.cleanText,
                topics: JSON.stringify(aiOutput.topics),
                subject: aiOutput.subject || "General"
            }
        });
        
        res.json({ note, topics: aiOutput.topics });
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

router.get('/:userId', async (req, res) => {
    try {
        const notes = await prisma.note.findMany({ where: { userId: req.params.userId }, orderBy: { createdAt: 'desc' } });
        res.json(notes);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

module.exports = router;
