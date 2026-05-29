const express = require('express');
const router = express.Router();
const db = require('../db');
const { ensureAuthenticated } = require('../config/passport');
const axios = require('axios');

router.post('/', ensureAuthenticated, async (req, res) => {
  const { tmdb_id, type, review_text, rating } = req.body;
  const user_id = req.session.user.id;

  if (!tmdb_id || !type || !review_text?.trim() || rating === undefined) {
    return res.status(400).json({ message: 'Missing required fields' });
  }

  const parsedRating = parseInt(rating, 10);
  if (isNaN(parsedRating) || parsedRating < 1 || parsedRating > 10) {
    return res.status(400).json({ message: 'Rating must be between 1 and 10' });
  }

  try {
    const [result] = await db.execute(
      `INSERT INTO user_reviews (tmdb_id, type, user_id, rating, review_text) VALUES (?, ?, ?, ?, ?)`,
      [tmdb_id, type, user_id, parsedRating, review_text.trim()]
    );

    // Trigger AI analysis
    try {
      await axios.post('http://localhost:3000/api/openai/analyze-reviews', {
        tmdb_id,
        type
      });
    } catch (aiErr) {
      console.error('AI analysis error:', aiErr.response?.data || aiErr.message);
      // Continue even if AI analysis fails
    }

    res.status(201).json({
      message: 'Review added',
      id: result.insertId
    });
  } catch (err) {
    console.error('Review insert error:', err);
    res.status(500).json({ message: 'Database error' });
  }
});

module.exports = router;