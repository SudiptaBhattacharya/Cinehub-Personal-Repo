// routes/public.js (NEW FILE)
const express = require('express');
const router = express.Router();
const pool = require('../db');
//const { ensureAdmin } = require('../config/adminAuth'); // Reuse ensureAuthenticated middleware

// Middleware: Require user to be logged in to view public lists.
const { ensureAuthenticated: ensureLoggedIn } = require('../config/passport'); // Import ensureAuthenticated and alias it

// This ensures *any logged-in user* (not just admins) can view public lists.
router.use(ensureLoggedIn); // Use the imported ensureLoggedIn function

// GET /api/public/users/:userId/watchlist - Get a specific user's watchlist
router.get('/users/:userId/watchlist', async (req, res) => {
    const targetUserId = req.params.userId;
    try {
        const [targetUser] = await pool.query('SELECT id, username FROM users WHERE id = ?', [targetUserId]);
        if (!targetUser.length) { return res.status(404).json({ message: 'User not found.' }); }
        const username = targetUser[0].username;

        const [watchlistItems] = await pool.query(
            `SELECT id, tmdb_id, type, title, poster_path, status, added_at
             FROM user_watchlists
             WHERE user_id = ?
             ORDER BY added_at DESC`,
            [targetUserId]
        );
        res.json({ username: username, watchlist: watchlistItems });
    } catch (err) {
        console.error('Public: Error fetching user watchlist for ID %s:', targetUserId, err);
        res.status(500).json({ message: 'Failed to fetch user watchlist.' });
    }
});

// GET /api/public/users/:userId/rankings - Get a specific user's rankings
router.get('/users/:userId/rankings', async (req, res) => {
    const targetUserId = req.params.userId;
    try {
        const [targetUser] = await pool.query('SELECT id, username FROM users WHERE id = ?', [targetUserId]);
        if (!targetUser.length) { return res.status(404).json({ message: 'User not found.' }); }
        const username = targetUser[0].username;

        // Note: This assumes `movies` table stores all needed details for rankings.
        // It joins with `movies` table for title/poster/etc., and retrieves notes/tags from it.
        const [userRankings] = await pool.query(
            `SELECT ur.tmdb_id, ur.type, ur.rank_position,
                    m.title, m.poster_path, m.overview, m.genres, m.notes,
                    GROUP_CONCAT(t.name) AS tags_csv -- Include tags for rankings
             FROM user_rankings ur
             JOIN movies m ON ur.tmdb_id = m.tmdb_id AND ur.type = m.type AND ur.user_id = m.user_id
             LEFT JOIN movie_tags mt ON m.id = mt.movie_id
             LEFT JOIN tags t ON mt.tag_id = t.id
             WHERE ur.user_id = ?
             GROUP BY ur.tmdb_id, ur.type, ur.rank_position, m.id -- Group by movies.id too to get all tags
             ORDER BY ur.rank_position ASC`,
            [targetUserId]
        );
        // Convert tags_csv back to array
        userRankings.forEach(item => {
            item.tags = item.tags_csv ? item.tags_csv.split(',') : [];
            delete item.tags_csv;
        });

        res.json({ username: username, ranked: userRankings });
    } catch (err) {
        console.error('Public: Error fetching user rankings for ID %s:', targetUserId, err);
        res.status(500).json({ message: 'Failed to fetch user rankings.' });
    }
});

// Optional: GET /api/public/users/:userId/library - Get a specific user's general library
router.get('/users/:userId/library', async (req, res) => {
    const targetUserId = req.params.userId;
    try {
        const [targetUser] = await pool.query('SELECT id, username FROM users WHERE id = ?', [targetUserId]);
        if (!targetUser.length) { return res.status(404).json({ message: 'User not found.' }); }
        const username = targetUser[0].username;

        const [libraryItems] = await pool.query(
            `SELECT m.id, m.tmdb_id, m.type, m.title, m.overview, m.poster_path, m.genres, m.notes, m.created_at,
                    GROUP_CONCAT(t.name) AS tags_csv -- Join tags as a comma-separated string
             FROM movies m
             LEFT JOIN movie_tags mt ON m.id = mt.movie_id
             LEFT JOIN tags t ON mt.tag_id = t.id
             WHERE m.user_id = ?
             GROUP BY m.id -- Group by movie to get all tags for each movie
             ORDER BY m.created_at DESC`,
            [targetUserId]
        );
        // Convert tags_csv back to array on server
        libraryItems.forEach(item => {
            item.tags = item.tags_csv ? item.tags_csv.split(',') : [];
            delete item.tags_csv;
        });
        res.json({ username: username, library: libraryItems });
    } catch (err) {
        console.error('Public: Error fetching user library for ID %s:', targetUserId, err);
        res.status(500).json({ message: 'Failed to fetch user library.' });
    }
});

module.exports = router;