// routes/rankings.js
const express = require('express');
const router = express.Router();
const pool = require('../db');

// GET /api/rankings - Get user's current ranking list and unranked library items
router.get('/', async (req, res) => { // Renamed from '/list' to just '/'
  const user = req.session.user;

  if (!user) {
    return res.status(401).json({ message: 'User must be logged in to view rankings' });
  }

  try {
    const [users] = await pool.query('SELECT id FROM users WHERE address = ?', [user.address]); // Use address for unique lookup
    if (!users.length) {
      return res.status(404).json({ message: 'User not found' });
    }
    const user_id = users[0].id;

    // Fetch all items saved by the user in their library (needed for both ranked and unranked)
    // Select minimal necessary info, like poster_path for display
    const [libraryItems] = await pool.query(
      `SELECT id AS library_id, tmdb_id, type, title, overview, poster_path
       FROM movies
       WHERE user_id = ?`,
      [user_id]
    );

    // Fetch user's current rankings
    const [userRankings] = await pool.query(
      `SELECT tmdb_id, type, rank_position
       FROM user_rankings
       WHERE user_id = ?
       ORDER BY rank_position ASC`, // Order by rank position for correct sequence
      [user_id]
    );

    // Map ranked items with full details from libraryItems
    const rankedItems = userRankings.map(rank => {
      // Find the full item details from the user's library
      const itemDetails = libraryItems.find(item => String(item.tmdb_id) === String(rank.tmdb_id) && item.type === rank.type);
      if (itemDetails) {
        return {
          ...itemDetails,
          rank_position: rank.rank_position // Add rank position to the item
        };
      }
      return null; // Should not happen if data is consistent
    }).filter(item => item !== null); // Remove any nulls if an item wasn't found (e.g., deleted from library)

    // Identify unranked items (items in library but not in rankings)
    const rankedTmdbIds = new Set(rankedItems.map(item => `${item.tmdb_id}-${item.type}`)); // Create a set of ranked IDs for quick lookup
    const unrankedItems = libraryItems.filter(item => !rankedTmdbIds.has(`${item.tmdb_id}-${item.type}`));

    res.json({
      ranked: rankedItems,
      unranked: unrankedItems
    });
  } catch (err) {
    console.error('Error fetching rankings and library items:', err);
    res.status(500).json({ message: 'Failed to fetch rankings and library items' });
  }
});

// NEW ROUTE: POST /api/rankings/add - Add an item to user's rankings (initially at the end)
router.post('/add', async (req, res) => {
    const { tmdb_id, type, title } = req.body; // title is just for feedback message
    const user = req.session.user;

    if (!user) {
        return res.status(401).json({ message: 'User must be logged in to add items to rankings.' });
    }
    if (!tmdb_id || !type) {
        return res.status(400).json({ message: 'tmdb_id and type are required.' });
    }

    try {
        const [users] = await pool.query('SELECT id FROM users WHERE address = ?', [user.address]);
        if (!users.length) {
            return res.status(404).json({ message: 'User not found.' });
        }
        const user_id = users[0].id;

        // Ensure item is in user's library before ranking it (important!)
        const [libraryCheck] = await pool.query(
          'SELECT id FROM movies WHERE user_id = ? AND tmdb_id = ? AND type = ?',
          [user_id, tmdb_id, type]
        );
        if (!libraryCheck.length) {
          return res.status(400).json({ message: 'Item must be in your library before adding to rankings.' });
        }

        // Check if item is already ranked to prevent duplicates
        const [existingRank] = await pool.query(
            'SELECT rank_position FROM user_rankings WHERE user_id = ? AND tmdb_id = ? AND type = ?',
            [user_id, tmdb_id, type]
        );
        if (existingRank.length) {
            return res.status(400).json({ message: 'Item is already in your rankings.' });
        }

        // Get the next available rank position (add to the very end of the list)
        const [maxRank] = await pool.query('SELECT MAX(rank_position) AS max_pos FROM user_rankings WHERE user_id = ?', [user_id]);
        const nextRank = (maxRank[0].max_pos || 0) + 1;

        await pool.query(
            'INSERT INTO user_rankings (user_id, tmdb_id, type, rank_position) VALUES (?, ?, ?, ?)',
            [user_id, tmdb_id, type, nextRank]
        );

        res.json({ message: `"${title}" added to your rankings successfully at position ${nextRank}.`, rank_position: nextRank });
    } catch (err) {
        console.error('Error adding item to rankings:', err);
        res.status(500).json({ message: 'Failed to add item to rankings.' });
    }
});

// POST /api/rankings/update - Update user's entire ranking order (e.g., from drag & drop or reordering logic)
router.post('/update', async (req, res) => {
  const { rankings } = req.body; // Expects an array of { tmdb_id, type } in the new order
  const user = req.session.user;

  if (!user) {
    return res.status(401).json({ message: 'User must be logged in to update rankings' });
  }

  if (!Array.isArray(rankings)) {
    return res.status(400).json({ message: 'Invalid rankings data: Must be an array.' });
  }

  try {
    const [users] = await pool.query('SELECT id FROM users WHERE address = ?', [user.address]);
    if (!users.length) {
      return res.status(404).json({ message: 'User not found.' });
    }
    const user_id = users[0].id;

    // Use a transaction for atomic update of rankings
    // This ensures all old ranks are deleted and new ones are inserted together,
    // preventing partial updates if an error occurs.
    await pool.getConnection(async (err, connection) => {
        if (err) throw err; // Re-throw to be caught by outer catch
        try {
            await connection.beginTransaction();

            // 1. Delete all existing rankings for the user
            await connection.query('DELETE FROM user_rankings WHERE user_id = ?', [user_id]);

            // 2. Insert new rankings based on the order sent from the frontend
            for (const [index, rankItem] of rankings.entries()) { // Iterate through the array to get new position
                // Ensure each item has necessary info
                if (!rankItem.tmdb_id || !rankItem.type) {
                    throw new Error(`Invalid rank data at index ${index}: missing tmdb_id or type.`);
                }
                await connection.query(
                    'INSERT INTO user_rankings (user_id, tmdb_id, type, rank_position) VALUES (?, ?, ?, ?)',
                    [user_id, rankItem.tmdb_id, rankItem.type, index + 1] // rank_position is 1-based index
                );
            }

            await connection.commit(); // Commit the transaction
            res.json({ message: 'Rankings updated successfully.' });
        } catch (txError) {
            await connection.rollback(); // Rollback on error
            throw txError; // Re-throw to be caught by outer catch
        } finally {
            connection.release(); // Release the connection back to the pool
        }
    });

  } catch (err) {
    console.error('Error updating rankings:', err);
    res.status(500).json({ message: 'Failed to update rankings.' });
  }
});

// NEW ROUTE: DELETE /api/rankings/remove/:tmdb_id/:type - Remove an item from rankings
router.delete('/remove/:tmdb_id/:type', async (req, res) => {
    const { tmdb_id, type } = req.params;
    const user = req.session.user;

    if (!user) {
        return res.status(401).json({ message: 'User must be logged in to remove from rankings' });
    }

    try {
        const [users] = await pool.query('SELECT id FROM users WHERE address = ?', [user.address]);
        if (!users.length) {
            return res.status(404).json({ message: 'User not found.' });
        }
        const user_id = users[0].id;

        const [result] = await pool.query(
            'DELETE FROM user_rankings WHERE user_id = ? AND tmdb_id = ? AND type = ?',
            [user_id, tmdb_id, type]
        );
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Item not found in your rankings.' });
        }

        // OPTIONAL: Re-normalize ranks after deletion to keep sequential numbers (1, 2, 3...)
        // This is good for display, but adds overhead.
        const [remainingRanks] = await pool.query(
            'SELECT id FROM user_rankings WHERE user_id = ? ORDER BY rank_position ASC',
            [user_id]
        );
        for (const [index, rankRow] of remainingRanks.entries()) {
            await pool.query('UPDATE user_rankings SET rank_position = ? WHERE id = ?', [index + 1, rankRow.id]);
        }

        res.json({ message: 'Item removed from rankings successfully.' });
    } catch (err) {
        console.error('Error removing item from rankings:', err);
        res.status(500).json({ message: 'Failed to remove item from rankings.' });
    }
});


// NEW ROUTE: GET /api/rankings/status/:tmdb_id/:type - Check if an item is ranked and its position
router.get('/status/:tmdb_id/:type', async (req, res) => {
    const { tmdb_id, type } = req.params;
    const user = req.session.user;

    if (!user) {
        return res.json({ isRanked: false, rank_position: null }); // Not logged in, so not ranked
    }

    try {
        const [users] = await pool.query('SELECT id FROM users WHERE address = ?', [user.address]);
        if (!users.length) { // User somehow not found in DB
            return res.json({ isRanked: false, rank_position: null });
        }
        const user_id = users[0].id;

        const [rankStatus] = await pool.query(
            'SELECT rank_position FROM user_rankings WHERE user_id = ? AND tmdb_id = ? AND type = ?',
            [user_id, tmdb_id, type]
        );

        if (rankStatus.length > 0) {
            res.json({ isRanked: true, rank_position: rankStatus[0].rank_position });
        } else {
            res.json({ isRanked: false, rank_position: null });
        }
    } catch (err) {
        console.error('Error checking ranking status:', err);
        res.status(500).json({ message: 'Failed to check ranking status.' });
    }
});


module.exports = router;