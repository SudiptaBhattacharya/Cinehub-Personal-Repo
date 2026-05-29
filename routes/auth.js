// routes/auth.js

const express = require('express');
const bcrypt = require('bcrypt');
const pool = require('../db');
const router = express.Router();

// Input validation function (now expecting 'address' as email)
const validateInput = (data, isSignup = false) => {
  const { username, password, address: emailAddress, physicalAddress } = data; // emailAddress is the email, physicalAddress is optional

  if (!username || username.length < 3) return 'Username must be at least 3 characters';
  if (!emailAddress || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailAddress)) return 'Valid email address is required';
  if (isSignup && (!password || password.length < 6)) return 'Password must be at least 6 characters for manual signup';

  return null;
};

router.post('/signup', async (req, res) => {
  const { username, password, address: emailAddress, avatar_base64, role } = req.body; // 'address' is the email

  const error = validateInput({ username, password, address: emailAddress }, true);
  if (error) return res.status(400).json({ message: error });

  try {
    // Check if email (address) already exists
    const [existing] = await pool.query('SELECT id FROM users WHERE address = ?', [emailAddress]);
    if (existing.length) return res.status(400).json({ message: 'Email address already registered' });

    const hash = await bcrypt.hash(password, 10);
    await pool.query(
      'INSERT INTO users (username, password, address, avatar_base64, role) VALUES (?, ?, ?, ?, ?)',
      [username, hash, emailAddress, avatar_base64 || null, 'user'] // address stores email
    );
    res.json({ message: 'Signup successful!' });
  } catch (err) {
    console.error('Signup error:', err);
    res.status(500).json({ message: 'Server error during signup' });
  }
});

router.post('/login', async (req, res) => {
  const { identifier, password } = req.body; // CRITICAL: Now receiving 'identifier'

  // Basic validation on the identifier and password
  if (!identifier || identifier.length < 3) {
      return res.status(400).json({ message: 'Email or Username is required and must be at least 3 characters.' });
  }
  if (!password || password.length < 6) {
      return res.status(400).json({ message: 'Password is required and must be at least 6 characters.' });
  }

  try {
    let users;
    // 1. Attempt to find user by 'address' (email)
    const [usersByAddress] = await pool.query('SELECT id, username, password, role, address FROM users WHERE address = ?', [identifier]);

    if (usersByAddress.length > 0) {
        users = usersByAddress;
    } else {
        // 2. If not found by address, attempt to find user by 'username'
        const [usersByUsername] = await pool.query('SELECT id, username, password, role, address FROM users WHERE username = ?', [identifier]);
        users = usersByUsername;
    }

    // If no user found by either method
    if (!users || users.length === 0) {
        console.log('Login Failed: No user found with identifier:', identifier);
        return res.status(400).json({ message: 'Invalid credentials.' }); // Generic error for security
    }

    const userFromDb = users[0]; // Take the first matching user (if username not unique)

    // 3. Check if account is OAuth-linked (password is NULL)
    if (userFromDb.password === null) {
        console.log('Login Failed: Account is OAuth-linked, requiring social login for identifier:', identifier);
        return res.status(400).json({ message: 'This account is linked via social media. Please log in with Google/Facebook.' });
    }

    // 4. Verify password for manual accounts
    const match = await bcrypt.compare(password, userFromDb.password);
    if (!match) {
        console.log('Login Failed: Incorrect password for identifier:', identifier);
        return res.status(400).json({ message: 'Invalid credentials.' });
    }

    // Login successful
    req.session.user = { id: userFromDb.id, username: userFromDb.username, role: userFromDb.role || 'user',
                      address: userFromDb.address };

    res.json({ message: 'Login successful', user: req.session.user });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ message: 'Server error during login' });
  }
});

router.get('/profile', async (req, res) => {
  const { user } = req.session;
  if (!user) return res.status(401).json({ message: 'Not logged in' });

  try {
    const [users] = await pool.query('SELECT username, address, avatar_base64 FROM users WHERE id = ?', [user.id]);
    if (!users.length) return res.status(404).json({ message: 'Profile not found' });
    res.json({ profile: users[0] });
  } catch (err) {
    console.error('Profile fetch error:', err);
    res.status(500).json({ message: 'Failed to fetch profile' });
  }
});

router.put('/profile', async (req, res) => {
  const { user } = req.session;
  if (!user) return res.status(401).json({ message: 'Not logged in' });

  const { username, newPassword, address: emailAddress, avatar_base64 } = req.body; // 'address' is email

  const error = validateInput({ username: 'temp', password: newPassword, address: emailAddress });
  if (error && !error.includes('Username')) return res.status(400).json({ message: error });


  try {
    const [currentUsers] = await pool.query('SELECT username, address, avatar_base64, password FROM users WHERE id = ?', [user.id]);
    const currentDbUser = currentUsers[0];
    if (!currentDbUser) {
        return res.status(404).json({ message: 'User profile not found in database.' });
    }

    if (emailAddress !== currentDbUser.address) {
        const [existingEmail] = await pool.query('SELECT id FROM users WHERE address = ? AND id != ?', [emailAddress, user.id]);
        if (existingEmail.length) {
            return res.status(400).json({ message: 'Email address already taken' });
        }
    }

    const hasChanges =
        username !== currentDbUser.username ||
        emailAddress !== currentDbUser.address ||
        (newPassword && newPassword.length >= 6) ||
        (avatar_base64 && avatar_base64 !== currentDbUser.avatar_base64);

    if (!hasChanges) {
      return res.status(400).json({ message: 'No changes detected' });
    }

    let query = 'UPDATE users SET username = ?, address = ?, avatar_base64 = ?';
    const params = [username, emailAddress, avatar_base64 || null];

    if (newPassword) {
        if (!currentDbUser.password) {
            return res.status(400).json({ message: 'Cannot set password for social media accounts. Please use social login.' });
        }
        const hash = await bcrypt.hash(newPassword, 10);
        query += ', password = ?';
        params.push(hash);
    }

    query += ' WHERE id = ?';
    params.push(user.id);

    await pool.query(query, params);

    if (req.session.user.username !== username) {
        req.session.user.username = username;
    }

    const [updated] = await pool.query('SELECT username, address, avatar_base64 FROM users WHERE id = ?', [user.id]);
    res.json({ message: 'Profile updated', user: req.session.user, profile: updated[0] });
  } catch (err) {
    console.error('Profile update error:', err);
    res.status(500).json({ message: 'Update failed' });
  }
});

router.get('/session', (req, res) => {
  if (req.session.user) {
    res.json({ user: req.session.user });
  } else {
    res.status(401).json({ message: 'Not logged in' });
  }
});

router.post('/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      console.error('Logout error:', err);
      return res.status(500).json({ message: 'Logout failed' });
    }
    res.json({ message: 'Logged out' });
  });
});

// Admin routes
router.post('/admin/add-user', async (req, res) => {
  const { username, password, address, avatar_base64 } = req.body;
  const { user } = req.session;

  if (!user || user.role !== 'admin') {
    return res.status(403).json({ message: 'Admin access required' });
  }

  const error = validateInput({ username, password, address }, true);
  if (error) return res.status(400).json({ message: error });

  try {
    const [existing] = await pool.query('SELECT * FROM users WHERE username = ?', [username]);
    if (existing.length) return res.status(400).json({ message: 'Username taken' });

    const hash = await bcrypt.hash(password, 10);
    await pool.query(
      'INSERT INTO users (username, password, address, avatar_base64, role) VALUES (?, ?, ?, ?, ?)',
      [username, hash, address, avatar_base64 || '', 'user']
    );
    res.json({ message: 'User added successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to add user' });
  }
});

router.delete('/admin/delete-user/:id', async (req, res) => {
  const { user } = req.session;
  const { id } = req.params;

  if (!user || user.role !== 'admin') {
    return res.status(403).json({ message: 'Admin access required' });
  }

  try {
    const [result] = await pool.query('DELETE FROM users WHERE id = ?', [id]);
    if (result.affectedRows === 0) return res.status(404).json({ message: 'User not found' });
    res.json({ message: 'User deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete user' });
  }
});

router.get('/admin/users', async (req, res) => {
  const { user } = req.session;

  if (!user || user.role !== 'admin') {
    return res.status(403).json({ message: 'Admin access required' });
  }

  try {
    const [users] = await pool.query('SELECT id, username, address, avatar_base64, role, created_at FROM users');
    res.json({ users });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch users' });
  }
});

router.put('/admin/edit-user/:id', async (req, res) => {
  const { user: sessionUser } = req.session;
  const { id } = req.params;
  const { username, password, address, avatar_base64, role } = req.body;

  if (!sessionUser || sessionUser.role !== 'admin') {
    return res.status(403).json({ message: 'Admin access required' });
  }

  const error = validateInput({ username, password, address });
  if (error) return res.status(400).json({ message: error });

  try {
    if (username) {
      const [existing] = await pool.query('SELECT * FROM users WHERE username = ? AND id != ?', [username, id]);
      if (existing.length) return res.status(400).json({ message: 'Username taken' });
    }

    let query = 'UPDATE users SET username = ?, address = ?, avatar_base64 = ?, role = ?';
    const params = [username || '', address || '', avatar_base64 || '', role || 'user'];

    if (password) {
      if (password.length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters' });
      const hash = await bcrypt.hash(password, 10);
      query += ', password = ?';
      params.push(hash);
    }

    query += ' WHERE id = ?';
    params.push(id);

    const [result] = await pool.query(query, params);
    if (result.affectedRows === 0) return res.status(404).json({ message: 'User not found' });
    res.json({ message: 'User updated successfully' });
  } catch (err) {
    console.error('Admin user update error:', err);
    res.status(500).json({ message: 'Failed to update user' });
  }
});

module.exports = router;