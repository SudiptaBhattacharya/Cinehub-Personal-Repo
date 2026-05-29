// routes/admin.js
const express = require('express');
const router = express.Router();
const pool = require('../db'); // Your database connection pool
const bcrypt = require('bcrypt'); // For password hashing when adding/editing users
const { ensureAdmin } = require('../config/adminAuth'); // Import the admin middleware

// Input validation function (adapted from your auth.js for admin user management)
const validateUserInput = (data, isNewUser = false) => {
    const { username, password, address, role } = data; // 'address' is email here
    if (!username || username.length < 3) return 'Username must be at least 3 characters';
    if (!address || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return 'Valid email address is required';
    // Password is required for NEW users
    if (isNewUser && (!password || password.length < 6)) return 'Password must be at least 6 characters for new users';
    // Role must be valid if provided
    if (role && !['user', 'admin'].includes(role)) return 'Invalid role specified';
    return null;
};

// Apply admin middleware to ALL routes defined in this router.
// This ensures only admins can access /api/admin/* endpoints.
router.use(ensureAdmin);

// GET /api/admin/users - List all registered users
router.get('/users', async (req, res) => {
    try {
        // Select necessary user details, EXCLUDING the password hash for security
        const [users] = await pool.query('SELECT id, username, address, avatar_base64, role, created_at FROM users');
        res.json({ users });
    } catch (err) {
        console.error('Admin: Error fetching users:', err);
        res.status(500).json({ message: 'Failed to fetch users' });
    }
});

// POST /api/admin/users - Add a new user (with specified role)
router.post('/users', async (req, res) => {
    const { username, password, address, avatar_base64, role } = req.body; // Admin can set role

    const error = validateUserInput({ username, password, address, role }, true); // 'true' for isNewUser
    if (error) return res.status(400).json({ message: error });

    try {
        // Check for email uniqueness (since 'address' is unique)
        const [existing] = await pool.query('SELECT id FROM users WHERE address = ?', [address]);
        if (existing.length) return res.status(400).json({ message: 'Email address already registered' });

        const hash = await bcrypt.hash(password, 10);
        await pool.query(
            'INSERT INTO users (username, password, address, avatar_base64, role) VALUES (?, ?, ?, ?, ?)',
            [username, hash, address, avatar_base64 || null, role] // avatar_base64 can be null initially
        );
        res.status(201).json({ message: 'User added successfully' });
    } catch (err) {
        console.error('Admin: Error adding user:', err);
        res.status(500).json({ message: 'Failed to add user' });
    }
});

// PUT /api/admin/users/:id - Edit specific user details (username, address, avatar, role, newPassword)
router.put('/users/:id', async (req, res) => {
    const userId = req.params.id;
    const { username, newPassword, address, avatar_base64, role } = req.body;

    const error = validateUserInput({ username, password: newPassword, address, role });
    if (error) return res.status(400).json({ message: error });

    try {
        // Fetch current user data to compare changes and protect against accidental self-downgrade
        const [currentUser] = await pool.query('SELECT id, username, address, avatar_base64, role, password FROM users WHERE id = ?', [userId]);
        if (!currentUser.length) return res.status(404).json({ message: 'User not found' });
        const userToUpdate = currentUser[0];

        // OPTIONAL SECURITY: Prevent an admin from downgrading their own role if they are the only admin.
        if (req.session.user.id == userId && userToUpdate.role === 'admin' && role === 'user') {
            const [adminCount] = await pool.query('SELECT COUNT(*) AS count FROM users WHERE role = "admin"');
            if (adminCount[0].count === 1) {
                return res.status(403).json({ message: 'Cannot downgrade the only administrator account.' });
            }
        }

        // Check for email uniqueness if changing email address
        if (address && address !== userToUpdate.address) {
            const [existingEmail] = await pool.query('SELECT id FROM users WHERE address = ? AND id != ?', [address, userId]);
            if (existingEmail.length) return res.status(400).json({ message: 'Email address already taken by another user' });
        }

        let query = 'UPDATE users SET username = ?, address = ?, avatar_base64 = ?, role = ?';
        const params = [username, address, avatar_base64 || null, role]; // avatar_base64 can be null

        // Handle password update if newPassword is provided
        if (newPassword) {
            // New password must be at least 6 characters
            if (newPassword.length < 6) return res.status(400).json({ message: 'New password must be at least 6 characters' });
            const hash = await bcrypt.hash(newPassword, 10);
            query += ', password = ?';
            params.push(hash);
        }
        // NOTE: This doesn't handle changing an OAuth user (password NULL) to a manual user (password required).
        // For now, assume admin either sets a password or manages via social login.

        query += ' WHERE id = ?';
        params.push(userId);

        const [result] = await pool.query(query, params);
        if (result.affectedRows === 0) return res.status(404).json({ message: 'User not found or no changes made' });
        res.json({ message: 'User updated successfully' });
    } catch (err) {
        console.error('Admin: Error updating user:', err);
        res.status(500).json({ message: 'Failed to update user' });
    }
});

// DELETE /api/admin/users/:id - Delete existing users
router.delete('/users/:id', async (req, res) => {
    const userId = req.params.id;

    try {
        // OPTIONAL SECURITY: Prevent an admin from deleting their own account
        if (req.session.user.id == userId) {
            return res.status(403).json({ message: 'Administrators cannot delete their own account via the admin panel.' });
        }

        const [result] = await pool.query('DELETE FROM users WHERE id = ?', [userId]);
        if (result.affectedRows === 0) return res.status(404).json({ message: 'User not found' });
        res.json({ message: 'User deleted successfully' });
    } catch (err) {
        console.error('Admin: Error deleting user:', err);
        res.status(500).json({ message: 'Failed to delete user' });
    }
});

//adding admin control over moderating reviews and discussions
// --- REVIEWS MODERATION ---

// List all reviews (user_reviews table, with movie_id/type)
router.get('/reviews', async (req, res) => {
    try {
      const [reviews] = await pool.query(
        `SELECT ur.id, ur.tmdb_id, ur.type, ur.user_id, u.username, ur.rating, ur.review_text, ur.created_at
         FROM user_reviews ur
         JOIN users u ON ur.user_id = u.id
         ORDER BY ur.created_at DESC`
      );
      res.json({ reviews });
    } catch (err) {
      console.error('Admin: Error fetching reviews:', err);
      res.status(500).json({ message: 'Failed to fetch reviews' });
    }
  });

  // Edit a review (content/rating)
  router.put('/reviews/:id', async (req, res) => {
    const { rating, review_text } = req.body;
    try {
      const [result] = await pool.query(
        'UPDATE user_reviews SET rating=?, review_text=? WHERE id=?',
        [rating, review_text, req.params.id]
      );
      if (result.affectedRows === 0) return res.status(404).json({ message: 'Review not found' });
      res.json({ message: 'Review updated' });
    } catch (err) {
      res.status(500).json({ message: 'Failed to update review' });
    }
  });

  // Delete a review
  router.delete('/reviews/:id', async (req, res) => {
    try {
      const [result] = await pool.query('DELETE FROM user_reviews WHERE id=?', [req.params.id]);
      if (result.affectedRows === 0) return res.status(404).json({ message: 'Review not found' });
      res.json({ message: 'Review deleted' });
    } catch (err) {
      res.status(500).json({ message: 'Failed to delete review' });
    }
  });

  // --- DISCUSSIONS MODERATION ---

  // List all discussion topics
  router.get('/discussions', async (req, res) => {
    try {
      const [topics] = await pool.query(
        `SELECT dt.id, dt.user_id, u.username, dt.title, dt.content, dt.created_at
         FROM discussion_topics dt
         JOIN users u ON dt.user_id = u.id
         ORDER BY dt.created_at DESC`
      );
      res.json({ discussions: topics });
    } catch (err) {
      res.status(500).json({ message: 'Failed to fetch discussions' });
    }
  });

  // Edit a discussion topic (title/content)
  router.put('/discussions/:id', async (req, res) => {
    const { title, content } = req.body;
    try {
      const [result] = await pool.query(
        'UPDATE discussion_topics SET title=?, content=? WHERE id=?',
        [title, content, req.params.id]
      );
      if (result.affectedRows === 0) return res.status(404).json({ message: 'Discussion not found' });
      res.json({ message: 'Discussion updated' });
    } catch (err) {
      res.status(500).json({ message: 'Failed to update discussion' });
    }
  });

  // Delete a discussion topic
  router.delete('/discussions/:id', async (req, res) => {
    try {
      const [result] = await pool.query('DELETE FROM discussion_topics WHERE id=?', [req.params.id]);
      if (result.affectedRows === 0) return res.status(404).json({ message: 'Discussion not found' });
      res.json({ message: 'Discussion deleted' });
    } catch (err) {
      res.status(500).json({ message: 'Failed to delete discussion' });
    }
  });

  module.exports = router;