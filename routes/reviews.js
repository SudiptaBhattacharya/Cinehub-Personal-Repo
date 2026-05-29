const express = require('express');
const router = express.Router();
const pool = require('../db');
const axios = require('axios'); // For TMDB API calls
require('dotenv').config();
const TMDB_API_KEY = process.env.TMDB_API_KEY;

// Helper to fetch movie title from TMDB (can be reused)

async function getMovieTitle(type, tmdb_id) {
    console.log(`getMovieTitle: Attempting to fetch title for type=${type}, tmdb_id=${tmdb_id}`); // New log
    try {
        const apiKey = process.env.TMDB_API_KEY;
        if (!apiKey) {
            console.error('getMovieTitle: TMDB API Key is missing!');
            return 'Unknown Title';
        }
        const tmdbUrl = `https://api.themoviedb.org/3/${type}/${tmdb_id}`; // Construct the URL
        console.log('getMovieTitle: Calling TMDB URL:', tmdbUrl); // New log: Check the URL being called
        const response = await axios.get(tmdbUrl, { params: { api_key: apiKey } });
        console.log('getMovieTitle: Raw TMDB Title Response Data:', response.data); // New log: Check the raw response
        return response.data.title || response.data.name || 'Unknown Title';
    } catch (error) {
        console.error('getMovieTitle: Error fetching movie title from TMDB:', error.response?.data || error.message);
        return 'Unknown Title';
    }
}

// Route to fetch ALL (User + TMDB) reviews for a specific movie/show
// This will be used by ReviewsComponent
// routes/reviews.js
router.get('/all/:type/:tmdb_id', async (req, res) => {
    const { type, tmdb_id } = req.params;

    try {
        // 1. Fetch user reviews from DB
        const [userReviewsFromDb] = await pool.query(
            `SELECT ur.*, u.username
             FROM user_reviews ur
             JOIN users u ON ur.user_id = u.id
             WHERE ur.tmdb_id = ? AND ur.type = ?
             ORDER BY ur.created_at DESC`,
            [tmdb_id, type]
        ); // <--- POTENTIAL FAILURE POINT 1 (DB query)

        // 2. Fetch TMDB reviews (THIS IS NOT THE PROBLEM, as InfoDetailComponent already got TMDB details)
        const apiKey = process.env.TMDB_API_KEY;
        if (!apiKey) {
            console.error('TMDB API Key is missing for reviews/all endpoint!');
            return res.status(500).json({ message: 'Server configuration error: TMDB API Key missing' });
        }
        // This part should be fine, as the frontend already confirmed TMDB access works for details.
        // It's possible this specific TMDB API call *here* fails if the ID is bad for reviews.
        const tmdbReviewsResponse = await axios.get(
            `https://api.themoviedb.org/3/${type}/${tmdb_id}/reviews`,
            { params: { api_key: apiKey } }
        );
        const tmdbReviews = tmdbReviewsResponse.data.results;

        // 3. Formatting and combining
        const formattedUserReviews = userReviewsFromDb.map(review => ({
            id: review.id,
            author: review.username,
            content: review.review_text,
            rating: review.rating,
            created_at: review.created_at,
            source: 'user'
        }));

        const formattedTmdbReviews = tmdbReviews.map(review => ({
            id: review.id,
            author: review.author,
            content: review.content,
            rating: review.author_details?.rating || null,
            created_at: review.created_at,
            source: 'tmdb'
        }));

        const combinedReviews = [...formattedUserReviews, ...formattedTmdbReviews].sort((a, b) =>
            new Date(b.created_at) - new Date(a.created_at)
        );

        res.json({
            reviews: combinedReviews,
            movieTitle: await getMovieTitle(type, tmdb_id) // <--- POTENTIAL FAILURE POINT 2 (getMovieTitle)
        });

    } catch (err) {
        console.error('Error fetching combined reviews in /api/reviews/all:', err.response?.data || err.message); // This is catching the 500
        res.status(500).json({ message: 'Failed to fetch reviews' });
    }
});

// Route to submit a review (this is your existing /submit route)
router.post('/submit', async (req, res) => {
    const { tmdb_id, type, rating, review_text } = req.body;
    const user = req.session.user; // Get user from session

    if (!user) {
        return res.status(401).json({ message: 'User must be logged in to submit a review' });
    }

    if (!tmdb_id || !type || !rating || rating < 1 || rating > 10) {
        return res.status(400).json({ message: 'Invalid review data: Missing tmdb_id, type, or rating (1-10)' });
    }

    try {
        const [users] = await pool.query('SELECT id FROM users WHERE username = ?', [user.username]);
        if (!users.length) {
            return res.status(404).json({ message: 'User not found in DB' });
        }
        const user_id = users[0].id;

        // Check if user has already reviewed this item
        const [existing] = await pool.query(
            'SELECT * FROM user_reviews WHERE tmdb_id = ? AND type = ? AND user_id = ?',
            [tmdb_id, type, user_id]
        );
        if (existing.length) {
            return res.status(400).json({ message: 'You have already reviewed this item' });
        }

        await pool.query(
            'INSERT INTO user_reviews (tmdb_id, type, user_id, rating, review_text) VALUES (?, ?, ?, ?, ?)',
            [tmdb_id, type, user_id, rating, review_text || ''] // Store empty string if no review text
        );
        res.status(201).json({ message: 'Review submitted successfully' }); // Use 201 Created
    } catch (err) {
        console.error('Error submitting review:', err);
        res.status(500).json({ message: 'Failed to submit review' });
    }
});

async function getTitleFromTMDB(type, tmdb_id) {
    try {
      let url, field;
      if (type === 'movie') {
        url = `https://api.themoviedb.org/3/movie/${tmdb_id}?api_key=${TMDB_API_KEY}`;
        field = 'title';
      } else {
        url = `https://api.themoviedb.org/3/tv/${tmdb_id}?api_key=${TMDB_API_KEY}`;
        field = 'name';
      }
      const res = await axios.get(url);
      return res.data[field] || tmdb_id;
    } catch {
      return tmdb_id;
    }
  }

  router.get('/user', async (req, res) => {
    const user = req.session.user;
    if (!user) {
      return res.status(401).json({ message: 'User must be logged in to view their reviews' });
    }
    try {
      const [users] = await pool.query('SELECT id FROM users WHERE username = ?', [user.username]);
      if (!users.length) {
        return res.status(404).json({ message: 'User not found' });
      }
      const user_id = users[0].id;
      const [userReviews] = await pool.query(
        `SELECT ur.*,
          COALESCE(m.title, mc.title, tc.name, ur.tmdb_id) AS title,
          agg.average_rating,
          agg.total_ratings
         FROM user_reviews ur
         LEFT JOIN movies m ON ur.tmdb_id = m.tmdb_id AND ur.type = m.type
         LEFT JOIN movies_tmdb_cache mc ON ur.tmdb_id = mc.tmdb_id AND ur.type = 'movie'
         LEFT JOIN tv_tmdb_cache tc ON ur.tmdb_id = tc.tmdb_id AND ur.type = 'tv'
         LEFT JOIN (
           SELECT tmdb_id, type, AVG(rating) AS average_rating, COUNT(*) AS total_ratings
           FROM user_reviews
           GROUP BY tmdb_id, type
         ) agg ON ur.tmdb_id = agg.tmdb_id AND ur.type = agg.type
         WHERE ur.user_id = ?
         ORDER BY ur.created_at DESC`,
        [user_id]
      );
      // Fetch missing titles
      for (const r of userReviews) {
        if (!r.title || !r.title.toString().trim()) {
          r.title = await getTitleFromTMDB(r.type, r.tmdb_id);
        }
      }
      res.json({ reviews: userReviews });
    } catch (err) {
      console.error('Error fetching user-specific reviews:', err);
      res.status(500).json({ message: 'Failed to fetch user reviews' });
    }
  });
// New route: GET /api/ratings - Aggregate ratings by movie/TV show
// Route: GET /api/reviews/ratings
router.get('/ratings', async (req, res) => {
    try {
      // Get aggregate ratings from user_reviews table
      const [ratings] = await pool.query(
        `SELECT ur.tmdb_id, ur.type,
                COUNT(ur.id) AS total_ratings,
                AVG(ur.rating) AS average_rating,
                m.title
           FROM user_reviews ur
           LEFT JOIN movies m ON ur.tmdb_id = m.tmdb_id AND ur.type = m.type
           GROUP BY ur.tmdb_id, ur.type
           HAVING COUNT(ur.id) > 0
           ORDER BY average_rating DESC`
      );

      // For any without title, fetch from TMDb
      for (const r of ratings) {
        if (!r.title || !r.title.toString().trim()) {
          r.title = await getTitleFromTMDB(r.type, r.tmdb_id);
        }
      }

      // Format for frontend
      const formattedRatings = ratings.map(rating => ({
        id: `${rating.tmdb_id}-${rating.type}`,
        tmdb_id: rating.tmdb_id,
        type: rating.type,
        title: rating.title || `Unknown ${rating.type}`,
        total_ratings: Number(rating.total_ratings),
        average_rating: rating.average_rating !== null ? Number(rating.average_rating) : null,
      }));

      res.json({ ratings: formattedRatings });
    } catch (err) {
      console.error('Error fetching aggregate ratings:', err);
      res.status(500).json({ message: 'Failed to fetch ratings' });
    }
  });

module.exports = router;