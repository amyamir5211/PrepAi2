const express = require('express');
const cors = require('cors');
require('dotenv').config({ override: true });

const app = express();
app.use(cors());
app.use(express.json());

// Routes
const authRoutes = require('./routes/auth.routes');
const notesRoutes = require('./routes/notes.routes');
const questionsRoutes = require('./routes/questions.routes');

app.use('/api/auth', authRoutes);
app.use('/api/notes', notesRoutes);
app.use('/api/questions', questionsRoutes);

const PORT = process.env.PORT || 3001;

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
