// routes/watchlist.js (NEW FILE)
const express = require('express');
const router = express.Router();
const pool = require('../db');

// POST /api/watchlist/add - Add/Update item to user's watchlist
// This endpoint adds a new item or updates the status of an existing one.
router.post('/add', async (req, res) => {
    const { tmdb_id, type, title, poster_path, status } = req.body;
    const user = req.session.user; // User object from session

    if (!user) {
        return res.status(401).json({ message: 'User must be logged in to manage watchlist.' });
    }
    // Basic validation for required fields and valid status
    if (!tmdb_id || !type || !title || !['watching', 'finished', 'planned'].includes(status)) {
        return res.status(400).json({ message: 'Missing required fields or invalid status provided.' });
    }

    try {
        // Get user_id from the database based on session address (email)
        const [users] = await pool.query('SELECT id FROM users WHERE address = ?', [user.address]);
        if (!users.length) {
            console.error('Watchlist: User not found in DB for address:', user.address);
            return res.status(404).json({ message: 'User not found in database.' });
        }
        const user_id = users[0].id;

        // Check if item already exists in user's watchlist
        const [existing] = await pool.query(
            'SELECT id FROM user_watchlists WHERE user_id = ? AND tmdb_id = ? AND type = ?',
            [user_id, tmdb_id, type]
        );

        if (existing.length) {
            // If exists, update its status and added_at timestamp
            await pool.query(
                'UPDATE user_watchlists SET status = ?, added_at = CURRENT_TIMESTAMP WHERE id = ?',
                [status, existing[0].id]
            );
            res.json({ message: 'Watchlist item updated successfully.' });
        } else {
            // If not exists, insert new item into watchlist
            const [result] = await pool.query(
                'INSERT INTO user_watchlists (user_id, tmdb_id, type, title, poster_path, status) VALUES (?, ?, ?, ?, ?, ?)',
                [user_id, tmdb_id, type, title, poster_path, status]
            );
            res.status(201).json({ message: 'Watchlist item added successfully.', watchlist_id: result.insertId });
        }
    } catch (err) {
        console.error('Watchlist: Error adding/updating item:', err);
        res.status(500).json({ message: 'Failed to add/update watchlist item.' });
    }
});

// GET /api/watchlist/list - Get ALL user's watchlist items (for the watchlist page)
router.get('/list', async (req, res) => {
    const user = req.session.user;

    if (!user) {
        return res.status(401).json({ message: 'User must be logged in to view watchlist.' });
    }

    try {
        const [users] = await pool.query('SELECT id FROM users WHERE address = ?', [user.address]);
        if (!users.length) {
            console.error('Watchlist: User not found in DB for address:', user.address);
            return res.status(404).json({ message: 'User not found in database.' });
        }
        const user_id = users[0].id;

        // Fetch all items from user_watchlists for this user
        let query = `SELECT id, tmdb_id, type, title, poster_path, status, added_at
                     FROM user_watchlists
                     WHERE user_id = ?
                     ORDER BY added_at DESC`; // Order by most recently added/updated

        const [items] = await pool.query(query, [user_id]);
        res.json({ watchlist: items });
    } catch (err) {
        console.error('Watchlist: Error fetching list:', err);
        res.status(500).json({ message: 'Failed to fetch watchlist.' });
    }
});

// GET /api/watchlist/status/:type/:tmdb_id - Get status of a single item in user's watchlist
// This endpoint is used by InfoDetailComponent to get the specific item's watchlist status.
router.get('/status/:type/:tmdb_id', async (req, res) => {
    const { type, tmdb_id } = req.params;
    const user = req.session.user;

    if (!user) {
        // If not logged in, it's not in *their* watchlist, so return null status
        return res.json({ status: null, message: 'Not logged in' });
    }
    if (!type || !tmdb_id) {
        return res.status(400).json({ message: 'Missing type or tmdb_id' });
    }

    try {
        const [users] = await pool.query('SELECT id FROM users WHERE address = ?', [user.address]);
        if (!users.length) {
            console.error('Watchlist: User not found in DB for address:', user.address);
            return res.json({ status: null, message: 'User not found' }); // User not found in DB
        }
        const user_id = users[0].id;

        const [item] = await pool.query(
            'SELECT status FROM user_watchlists WHERE user_id = ? AND tmdb_id = ? AND type = ?',
            [user_id, tmdb_id, type]
        );

        if (item.length) {
            res.json({ status: item[0].status }); // Return the status if found
        } else {
            res.json({ status: null }); // Item not found in watchlist
        }
    } catch (err) {
        console.error('Watchlist: Error fetching single item status:', err);
        res.status(500).json({ message: 'Failed to fetch watchlist item status' });
    }
});


// DELETE /api/watchlist/:id - Remove item from watchlist (ID of the watchlist entry)
router.delete('/:id', async (req, res) => {
    const itemId = req.params.id; // This is the 'id' from the user_watchlists table
    const user = req.session.user;

    if (!user) {
        return res.status(401).json({ message: 'User must be logged in to delete watchlist item' });
    }

    try {
        const [users] = await pool.query('SELECT id FROM users WHERE address = ?', [user.address]);
        if (!users.length) {
            console.error('Watchlist: User not found in DB for address:', user.address);
            return res.status(404).json({ message: 'User not found in database.' });
        }
        const user_id = users[0].id;

        // Delete from user_watchlists, ensuring it belongs to the logged-in user
        const [result] = await pool.query(
            'DELETE FROM user_watchlists WHERE id = ? AND user_id = ?',
            [itemId, user_id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Watchlist item not found or you do not have permission to delete it.' });
        }
        res.json({ message: 'Watchlist item deleted successfully.' });
    } catch (err) {
        console.error('Watchlist: Error deleting item:', err);
        res.status(500).json({ message: 'Failed to delete watchlist item.' });
    }
});

module.exports = router;