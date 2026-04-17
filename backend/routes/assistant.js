/**
 * AI Teaching Assistant Routes
 * Proxies to Python FastAPI RAG service
 */

const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const fetch = require('node-fetch');
const FormData = require('form-data');
const { protect } = require('../middleware/auth');
const logger = require('../utils/logger');

// Multer for document uploads
const docStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '../uploads/documents');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}_${safeName}`);
  }
});

const uploadDoc = multer({
  storage: docStorage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
  fileFilter: (req, file, cb) => {
    const allowed = /pdf|txt|md|docx/;
    if (allowed.test(path.extname(file.originalname).toLowerCase())) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF, TXT, MD, DOCX allowed'));
    }
  }
});

// =====================
// POST /api/assistant/upload
// Upload study material (PDF etc.)
// =====================
router.post('/upload', protect, uploadDoc.single('document'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No document uploaded' });

    // Forward to AI service for embedding generation
    const form = new FormData();
    form.append('file', fs.createReadStream(req.file.path), req.file.filename);
    form.append('subject', req.body.subject || 'General');
    form.append('title', req.body.title || req.file.originalname);

    let docInfo = { filename: req.file.filename, subject: req.body.subject };

    try {
      const aiRes = await fetch(`${process.env.AI_SERVICE_URL}/rag/upload`, {
        method: 'POST',
        body: form,
        headers: form.getHeaders()
      });

      if (aiRes.ok) {
        const data = await aiRes.json();
        docInfo = { ...docInfo, ...data };
        logger.info(`Document uploaded and indexed: ${req.file.filename}`);
      }
    } catch (aiError) {
      logger.warn(`AI service unavailable for document indexing: ${aiError.message}`);
    }

    res.json({
      message: 'Document uploaded and indexed successfully',
      document: {
        id: docInfo.doc_id || Date.now().toString(),
        filename: req.file.originalname,
        size: req.file.size,
        subject: req.body.subject,
        uploadedAt: new Date()
      }
    });

  } catch (error) {
    logger.error(`Upload document error: ${error.message}`);
    res.status(500).json({ error: 'Failed to upload document' });
  }
});

// =====================
// POST /api/assistant/chat
// Ask a question to the RAG assistant
// =====================
router.post('/chat', protect, async (req, res) => {
  try {
    const { question, subject, sessionId } = req.body;

    if (!question || question.trim().length === 0) {
      return res.status(400).json({ error: 'Question cannot be empty' });
    }

    // Forward to Python AI service
    const aiRes = await fetch(`${process.env.AI_SERVICE_URL}/rag/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, subject, session_id: sessionId })
    });

    if (!aiRes.ok) {
      const err = await aiRes.json().catch(() => ({}));
      throw new Error(err.detail || 'AI service error');
    }

    const data = await aiRes.json();

    res.json({
      answer: data.answer,
      sources: data.sources || [],
      sessionId: data.session_id || sessionId
    });

  } catch (error) {
    logger.error(`Chat error: ${error.message}`);
    
    // Provide fallback response if AI service is down
    res.status(503).json({
      error: 'AI service temporarily unavailable',
      fallback: 'The AI teaching assistant is currently offline. Please ensure the Python AI service is running.'
    });
  }
});

// =====================
// GET /api/assistant/documents
// List uploaded documents
// =====================
router.get('/documents', protect, async (req, res) => {
  try {
    const aiRes = await fetch(`${process.env.AI_SERVICE_URL}/rag/documents`);
    if (aiRes.ok) {
      const data = await aiRes.json();
      return res.json(data);
    }
    throw new Error('AI service error');
  } catch (error) {
    // Fallback: list files from uploads folder
    const dir = path.join(__dirname, '../uploads/documents');
    if (!fs.existsSync(dir)) return res.json({ documents: [] });
    
    const files = fs.readdirSync(dir).map(f => ({
      filename: f,
      size: fs.statSync(path.join(dir, f)).size,
      uploadedAt: fs.statSync(path.join(dir, f)).mtime
    }));
    
    res.json({ documents: files });
  }
});

// =====================
// DELETE /api/assistant/documents/:docId
// Remove a document from the knowledge base
// =====================
router.delete('/documents/:docId', protect, async (req, res) => {
  try {
    const aiRes = await fetch(`${process.env.AI_SERVICE_URL}/rag/documents/${req.params.docId}`, {
      method: 'DELETE'
    });
    if (aiRes.ok) {
      res.json({ message: 'Document removed' });
    } else {
      res.status(500).json({ error: 'Failed to remove document' });
    }
  } catch (error) {
    res.status(500).json({ error: 'AI service unavailable' });
  }
});

module.exports = router;
