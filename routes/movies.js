// routes/movies.js
const express = require('express');
const router = express.Router();
const pool = require('../db'); // Import your MySQL connection pool

// Helper function to process tags within a transaction (can be reused by save and update)
// This function takes a database connection object.
// Helper function to process tags within a transaction (reused by save and update)
async function processTags(movieId, newTagsArray, connection) {
  console.log('Processing tags for movieId:', movieId, 'tags:', newTagsArray);
  await connection.query('DELETE FROM movie_tags WHERE movie_id = ?', [movieId]);
  if (!newTagsArray || newTagsArray.length === 0) return;
  for (const tagName of newTagsArray) {
    let [tagResult] = await connection.query('SELECT id FROM tags WHERE name = ?', [tagName.toLowerCase()]);
    let tagId;
    if (tagResult.length === 0) {
      const [insertTagResult] = await connection.query('INSERT INTO tags (name) VALUES (?)', [tagName.toLowerCase()]);
      tagId = insertTagResult.insertId;
    } else {
      tagId = tagResult[0].id;
    }
    await connection.query('INSERT INTO movie_tags (movie_id, tag_id) VALUES (?, ?)', [movieId, tagId]);
  }
}

// GET /api/movies/list - Get user's saved movies from MySQL 'movies' table
// This will now join with 'tags' and 'movie_tags' to retrieve tags.
router.get('/list', async (req, res) => {
  if (!req.session.user) { /* ... */ }
  const [users] = await pool.query('SELECT id FROM users WHERE address = ?', [req.session.user.address]);
  if (!users.length) { /* ... */ }
  const user_id = users[0].id;

  try {
      const [userMovies] = await pool.query(
          `SELECT m.id, m.tmdb_id, m.type, m.title, m.overview, m.poster_path, m.genres, m.notes, m.created_at,
                  GROUP_CONCAT(t.name) AS tags_csv -- Join tags as a comma-separated string
           FROM movies m
           LEFT JOIN movie_tags mt ON m.id = mt.movie_id
           LEFT JOIN tags t ON mt.tag_id = t.id
           WHERE m.user_id = ?
           GROUP BY m.id -- Group by movie to get all tags for each movie
           ORDER BY m.created_at DESC`,
          [user_id]
      );
      // Convert tags_csv back to an array on the server side
      userMovies.forEach(movie => {
          movie.tags = movie.tags_csv ? movie.tags_csv.split(',') : [];
          delete movie.tags_csv; // Remove the raw CSV string
      });
      res.json({ movies: userMovies });
  } catch (err) {
      console.error('Error fetching library from DB (with tags):', err);
      res.status(500).json({ message: 'Failed to fetch library' });
  }
});

// GET /api/movies/search - Search user's saved movies in MySQL 'movies' table
router.get('/search', async (req, res) => {
  const query = req.query.query;
  if (!req.session.user) {
    return res.status(401).json({ message: 'Unauthorized: Please log in to search your library' });
  }
  if (!query) {
    return router.get('/list')(req, res);
  }

  try {
    const [users] = await pool.query('SELECT id FROM users WHERE address = ?', [req.session.user.address]);
    if (!users.length) {
      return res.status(404).json({ message: 'User not found in database.' });
    }
    const user_id = users[0].id;

    const lowerCaseQuery = `%${query.toLowerCase()}%`;

    // Search includes notes and tags!
    const [filteredMovies] = await pool.query(
      `SELECT m.id, m.tmdb_id, m.type, m.title, m.overview, m.poster_path, m.genres, m.notes, m.created_at,
              GROUP_CONCAT(t.name) AS tags_csv
       FROM movies m
       LEFT JOIN movie_tags mt ON m.id = mt.movie_id
       LEFT JOIN tags t ON mt.tag_id = t.id
       WHERE m.user_id = ?
         AND (
           LOWER(m.title) LIKE ?
           OR LOWER(m.overview) LIKE ?
           OR LOWER(m.genres) LIKE ?
           OR LOWER(m.notes) LIKE ?
           OR LOWER(t.name) LIKE ?
         )
       GROUP BY m.id`,
      [user_id, lowerCaseQuery, lowerCaseQuery, lowerCaseQuery, lowerCaseQuery, lowerCaseQuery]
    );
    filteredMovies.forEach(movie => {
      movie.tags = movie.tags_csv ? movie.tags_csv.split(',') : [];
      delete movie.tags_csv;
    });
    res.json({ movies: filteredMovies });
  } catch (err) {
    console.error('Error searching library in DB:', err.message, err.stack);
    res.status(500).json({ message: 'Failed to search library' });
  }
});

// GET /api/movies/details - Check if a specific movie is in user's MySQL library
// This will now join with 'tags' and 'movie_tags' to retrieve tags.
router.get('/details', async (req, res) => {
    //debug
    console.log('Details request received:', req.query, 'Session:', req.session.user);

  const { tmdb_id, type } = req.query;
  if (!req.session.user) { /* ... */ }
  const [users] = await pool.query('SELECT id FROM users WHERE address = ?', [req.session.user.address]);
  if (!users.length) { /* ... */ }
  const user_id = users[0].id;

  try {
      const [movie] = await pool.query(
          `SELECT m.id AS library_id, m.tmdb_id, m.type, m.title, m.overview, m.poster_path, m.genres, m.notes, m.created_at,
                  GROUP_CONCAT(t.name) AS tags_csv -- Join tags as a comma-separated string
           FROM movies m
           LEFT JOIN movie_tags mt ON m.id = mt.movie_id
           LEFT JOIN tags t ON mt.tag_id = t.id
           WHERE m.user_id = ? AND m.tmdb_id = ? AND m.type = ?
           GROUP BY m.id`, // Group by movie to get all tags for each movie
          [user_id, tmdb_id, type]
      );
      if (!movie.length) { return res.status(404).json({ message: 'Movie not found in library for this user' }); }
      // Convert tags_csv back to an array on the server side
      movie[0].tags = movie[0].tags_csv ? movie[0].tags_csv.split(',') : [];
      delete movie[0].tags_csv; // Remove the raw CSV string
      res.json(movie[0]);
  } catch (err) {
      console.error('Error fetching movie details from DB (with tags):', err);
      res.status(500).json({ message: 'Failed to fetch movie details' });
  }
});

// POST /api/movies/save - Save a movie to user's MySQL library
// This will now use the processTags helper.
router.post('/save', async (req, res) => {
  console.log('Save request received:', req.body);
  if (!req.session.user) {
    return res.status(401).json({ message: 'Unauthorized' });
  }
  const [users] = await pool.query('SELECT id FROM users WHERE address = ?', [req.session.user.address]);
  if (!users.length) {
    return res.status(404).json({ message: 'User not found' });
  }
  const user_id = users[0].id;

  const { tmdb_id, type, title, overview, poster_path, genres, notes, tags } = req.body;

  if (!tmdb_id || !type || !title || !overview) {
    return res.status(400).json({ message: 'Missing required fields' });
  }

  try {
    const [existingMovie] = await pool.query(
      `SELECT id FROM movies WHERE user_id = ? AND tmdb_id = ? AND type = ?`,
      [user_id, tmdb_id, type]
    );
    if (existingMovie.length) {
      return res.status(400).json({ message: 'Movie already in library for this user' });
    }
    //fixing : using promise-based getConnection, not callback:
    const connection = await pool.getConnection();

      try {
        await connection.beginTransaction();
        console.log('Inserting movie with user_id:', user_id, 'tmdb_id:', tmdb_id);
        const [result] = await connection.query(
          `INSERT INTO movies (user_id, tmdb_id, type, title, overview, poster_path, genres, notes)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [user_id, tmdb_id, type, title, overview, poster_path, genres, notes || null]
        );
        const new_movie_db_id = result.insertId;
        console.log('Inserted movie with id:', new_movie_db_id);

        //process tags
        await processTags(new_movie_db_id, tags, connection);
        await connection.commit();
        res.status(201).json({ message: 'Movie saved successfully', library_id: new_movie_db_id });
      }
      catch (txError) {
        await connection.rollback();
        //console.error('Transaction error during save:', txError);
        res.status(500).json({ message: 'Failed to save movie' });

      } finally {
        connection.release();
      }
    }
  catch (err) {
    console.error('Error saving movie to DB:', err);
    res.status(500).json({ message: 'Failed to save movie' });
  }
});


// NEW ROUTE: PUT /api/movies/:id - Update an existing movie's notes/tags/genres etc. in MySQL

router.put('/:id', async (req, res) => {
  const movieId = req.params.id;
  console.log('PUT request received for movieId:', movieId, 'with body:', req.body);
  if (!req.session.user) return res.status(401).json({ message: 'Unauthorized' });
  const [users] = await pool.query('SELECT id FROM users WHERE address = ?', [req.session.user.address]);
  if (!users.length) return res.status(404).json({ message: 'User not found' });
  const user_id = users[0].id;

  const { notes, tags } = req.body;

  try {
    const [existingMovie] = await pool.query('SELECT id FROM movies WHERE id = ? AND user_id = ?', [movieId, user_id]);
    if (!existingMovie.length) return res.status(404).json({ message: 'Movie not found or unauthorized' });

    const connection = await pool.getConnection();

      try {
        await connection.beginTransaction();
        //update notes
        console.log('Updating notes for movieId:', movieId, 'to:', notes);
        await connection.query('UPDATE movies SET notes = ? WHERE id = ?', [notes || null, movieId]);

        //update tags
        console.log('Processing tags for movieId:', movieId, 'with:', tags);
        await processTags(movieId, tags, connection);
        await connection.commit();
        console.log('Transaction committed for movieId:', movieId);
        res.json({ message: 'Movie details updated successfully' });
      }
      catch (txError) {
        await connection.rollback();
        //console.error('Transaction failed:', txError.message, txError.stack);
        res.status(500).json({ message: 'Failed to update movie details' });

      } finally {
        connection.release();
      }
    }
  catch (err) {
    //console.error('Error updating movie:', err.message, err.stack);
    res.status(500).json({ message: 'Failed to update movie details' });
  }
});


// NEW: DELETE /api/movies/:id - Delete a movie from user's MySQL library
router.delete('/:id', async (req, res) => { // :id here is the 'id' of the row in the 'movies' table
  const movieId = req.params.id; // This is the internal ID of the movie entry in YOUR DB
  if (!req.session.user) {
      return res.status(401).json({ message: 'Unauthorized: Please log in to delete movies' });
  }

  try {
      const [users] = await pool.query('SELECT id FROM users WHERE address = ?', [req.session.user.address]);
      if (!users.length) {
          console.error('Movies Delete: User not found in DB for address:', req.session.user.address);
          return res.status(404).json({ message: 'User not found in database.' });
      }
      const user_id = users[0].id;

      // Delete from MySQL 'movies' table, ensuring it belongs to the logged-in user
      const [result] = await pool.query(
          `DELETE FROM movies WHERE id = ? AND user_id = ?`,
          [movieId, user_id]
      );

      if (result.affectedRows === 0) {
          return res.status(404).json({ message: 'Movie not found in your library or you do not have permission to delete it.' });
      }
      res.json({ message: 'Movie deleted successfully.' });
  } catch (err) {
      console.error('Error deleting movie from DB:', err);
      res.status(500).json({ message: 'Failed to delete movie.' });
  }
});

//NEW route: '/search-history', tracking search results and storing in DB to
//assist with recommendations
router.post('/search-history', async (req, res) => {
  console.log("Received search-history POST:", req.body, req.session.user);
  if (!req.session.user) return res.status(401).json({ message: 'Unauthorized' });
  const { query } = req.body;
  if (!query) return res.status(400).json({ message: 'Search query required' });
  const [users] = await pool.query('SELECT id FROM users WHERE address = ?', [req.session.user.address]);
  if (!users.length) return res.status(404).json({ message: 'User not found' });
  const user_id = users[0].id;
  try {
    await pool.query('INSERT INTO search_history (user_id, query) VALUES (?, ?)', [user_id, query]);
    res.json({ message: 'Search recorded' });
  } catch (err) {
    console.error('Error recording search history:', err);
    res.status(500).json({ message: 'Failed to record search' });
  }
});

//new route: fetch users' search history and library items from backend
//send those as prompt to OpenAI on get Ai recommendation button
router.get('/personalization-data', async (req, res) => {
  if (!req.session.user) return res.status(401).json({ message: 'Unauthorized' });
  const [users] = await pool.query('SELECT id FROM users WHERE address = ?', [req.session.user.address]);
  if (!users.length) return res.status(404).json({ message: 'User not found' });

  const user_id = users[0].id;
  try {
    //get recent searches and library items
    const [historyRows] = await pool.query(
      'SELECT query FROM search_history WHERE user_id = ? ORDER BY created_at DESC LIMIT 10', [user_id]);

    const [libraryRows] = await pool.query(
      'SELECT title, genres FROM movies WHERE user_id = ?', [user_id]);

      const uniqueQueries = Array.from(new Set(historyRows.map(r => r.query)))
    .filter(q => q.length > 2)
    .slice(0, 5); // Last 5 unique, meaningful searches

    res.json({
      uniqueQueries,
      libraryRows
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch personalization data' });
  }
});


module.exports = router;