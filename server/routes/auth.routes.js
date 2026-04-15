const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

router.post('/login', async (req, res) => {
    const { email } = req.body;
    try {
        if (!email) return res.status(400).json({ error: "Email is required" });
        let user = await prisma.user.findUnique({ where: { email } });
        if (!user) {
            user = await prisma.user.create({ data: { email, name: email.split('@')[0] } });
        }
        res.json({ token: user.id, user }); // Simple prototype mock token
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

module.exports = router;
