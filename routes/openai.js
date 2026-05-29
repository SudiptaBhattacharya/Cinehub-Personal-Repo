const express = require('express');
const router = express.Router();
<<<<<<< HEAD
const { ask: askOpenAI } = require('../config/openaiService');
const db = require('../db');
=======
const { ask } = require('../config/openaiService');
>>>>>>> db8c7febef1b222aec0b4e569260b8e058362e32

router.post('/ask', async (req, res) => {
  const { prompt } = req.body;
  console.log('OpenAI request received with prompt:', prompt); // Debug log
  if (!prompt) {
    return res.status(400).json({ message: 'Prompt is required' });
  }
  try {
    const response = await ask(prompt);
    res.json({ response });
  } catch (error) {
    console.error('OpenAI API error:', error.message);
    res.status(500).json({ message: error.message });
  }
});

<<<<<<< HEAD
router.post('/analyze-reviews', async (req, res) => {
  const { tmdb_id, type } = req.body;

  if (!tmdb_id || !type) {
    return res.status(400).json({ message: 'Missing required fields' });
  }

  try {
    const [reviews] = await db.execute(
      'SELECT review_text FROM user_reviews WHERE tmdb_id = ? AND type = ? AND review_text IS NOT NULL AND review_text != ""',
      [tmdb_id, type]
    );

    if (!reviews.length) {
      return res.status(404).json({ message: 'No reviews found for analysis' });
    }

    const reviewText = reviews.map(r => r.review_text).join('\n');
    const prompt = `Analyze the sentiment of the following reviews and provide a rating score out of 10 based on the overall sentiment. Focus on the positivity or negativity expressed in the text. Reviews:\n${reviewText}\n\nReturn the rating as a number between 1 and 10.`;

    const result = await askOpenAI(prompt);
    const aiRating = parseFloat(result);

    if (isNaN(aiRating) || aiRating < 1 || aiRating > 10) {
      throw new Error('Invalid AI-generated rating');
    }

    await db.execute(
      'UPDATE user_reviews SET ai_rating = ? WHERE tmdb_id = ? AND type = ?',
      [aiRating, tmdb_id, type]
    );

    res.json({ message: 'Reviews analyzed and ratings updated', aiRating });
  } catch (err) {
    console.error('Review analysis error:', err);
    res.status(500).json({ message: 'Failed to analyze reviews' });
  }
});

module.exports = router;
=======
module.exports = router;
>>>>>>> db8c7febef1b222aec0b4e569260b8e058362e32
