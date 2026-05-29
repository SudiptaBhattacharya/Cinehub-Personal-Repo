// routes/discussions.js
const express = require('express');
const router = express.Router();
const pool = require('../db');

// GET /api/discussions - Fetch all discussion topics
router.get('/', async (req, res) => {
  try {
    // Select from discussion_topics table, joining with users to get username
    const [discussions] = await pool.query(
      `SELECT dt.id, dt.user_id, u.username, dt.title, dt.content, dt.created_at
       FROM discussion_topics dt
       JOIN users u ON dt.user_id = u.id -- Join to ensure correct username
       ORDER BY dt.created_at DESC`
    );
    res.json({ discussions });
  } catch (err) {
    console.error('Discussions: Error fetching topics:', err);
    res.status(500).json({ message: 'Failed to load discussions' });
  }
});

// POST /api/discussions - Add a new discussion topic
router.post('/', async (req, res) => {
    const { title, content } = req.body;
    const user = req.session.user; // Get user from session

    if (!user) {
        return res.status(401).json({ message: 'User must be logged in to post a discussion' });
    }
    // Basic validation for title and content
    if (!title || title.length < 5) {
        return res.status(400).json({ message: 'Title is required and must be at least 5 characters.' });
    }
    if (!content || content.length < 10) {
        return res.status(400).json({ message: 'Content is required and must be at least 10 characters.' });
    }

    try {
        // Get user_id from the database based on session address (email)
        const [users] = await pool.query('SELECT id FROM users WHERE address = ?', [user.address]);
        if (!users.length) {
            console.error('Discussions: User not found in DB for address:', user.address);
            return res.status(404).json({ message: 'User not found in database.' });
        }
        const user_id = users[0].id;

        // Insert new discussion topic
        await pool.query(
            'INSERT INTO discussion_topics (user_id, username, title, content) VALUES (?, ?, ?, ?)',
            [user_id, user.username, title, content] // Store username from session for display simplicity
        );
        res.status(201).json({ message: 'Discussion topic posted successfully!' });
    } catch (err) {
        console.error('Discussions: Error posting topic:', err);
        res.status(500).json({ message: 'Failed to post discussion topic.' });
    }
});

// Optional: Admin Moderation (PUT and DELETE for discussion_topics)
// If time permits,can add these to routes/admin.js similar to review moderation.
// router.put('/admin/discussion_topics/:id', async (req, res) => { /* ... */ });
// router.delete('/admin/discussion_topics/:id', async (req, res) => { /* ... */ });

// NEW ROUTE: GET /api/discussions/topic/:topic_id - Fetch a single discussion topic AND its comments
router.get('/topic/:topic_id', async (req, res) => {
    const topicId = req.params.topic_id;

    try {
        // 1. Fetch the main topic details
        const [topics] = await pool.query(
            `SELECT dt.id, dt.user_id, u.username, dt.title, dt.content, dt.created_at
             FROM discussion_topics dt
             JOIN users u ON dt.user_id = u.id
             WHERE dt.id = ?`,
            [topicId]
        );
        if (!topics.length) {
            return res.status(404).json({ message: 'Discussion topic not found.' });
        }
        const topic = topics[0]; // The main topic object

        // 2. Fetch all comments for this topic
        const [comments] = await pool.query(
            `SELECT dc.id, dc.topic_id, dc.user_id, u.username, dc.comment_text, dc.created_at
             FROM discussion_comments dc
             JOIN users u ON dc.user_id = u.id
             WHERE dc.topic_id = ?
             ORDER BY dc.created_at ASC`, // Order comments chronologically
            [topicId]
        );

        res.json({ topic, comments }); // Return both the topic and its comments
    } catch (err) {
        console.error('Discussions: Error fetching single topic/comments (Topic ID: %s):', topicId, err);
        res.status(500).json({ message: 'Failed to load discussion topic or comments.' });
    }
});

// NEW ROUTE: POST /api/discussions/topic/:topic_id/comment - Add a new comment to a specific topic
router.post('/topic/:topic_id/comment', async (req, res) => {
    const topicId = req.params.topic_id;
    const { comment_text } = req.body; // The comment content
    console.log(`Discussions: POST /topic/${topicId}/comment received. Body:`, req.body);
    const user = req.session.user; // Get user from session

    if (!user) {
        return res.status(401).json({ message: 'User must be logged in to post a comment.' });
    }
    if (!comment_text || comment_text.length < 5) { // Basic validation
        return res.status(400).json({ message: 'Comment cannot be empty and must be at least 5 characters.' });
    }

    try {
        // Optional: Verify topic exists before adding comment (good practice)
        const [topics] = await pool.query('SELECT id FROM discussion_topics WHERE id = ?', [topicId]);
        if (!topics.length) {
            return res.status(404).json({ message: 'Discussion topic not found.' });
        }

        const [users] = await pool.query('SELECT id FROM users WHERE address = ?', [user.address]);
        if (!users.length) {
            console.error('Discussions: User not found in DB for address:', user.address);
            return res.status(404).json({ message: 'User not found in database.' });
        }
        const user_id = users[0].id;

        // Insert new comment
        await pool.query(
            'INSERT INTO discussion_comments (topic_id, user_id, username, comment_text) VALUES (?, ?, ?, ?)',
            [topicId, user_id, user.username, comment_text]
        );
        res.status(201).json({ message: 'Comment posted successfully!' });
    } catch (err) {
        console.error('Discussions: Error posting comment to topic (Topic ID: %s):', topicId, err);
        res.status(500).json({ message: 'Failed to post comment.' });
    }
});

module.exports = router;