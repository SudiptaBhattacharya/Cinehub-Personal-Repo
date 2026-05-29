CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(255)  NOT NULL,
  password VARCHAR(255),
  address VARCHAR(255) UNIQUE NOT NULL,
  avatar_base64 TEXT,
  role ENUM('user', 'admin') DEFAULT 'user',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create profiles table (for storing user profile data)
CREATE TABLE IF NOT EXISTS profiles (
  user_id INT PRIMARY KEY,
  username VARCHAR(255)  NOT NULL,
  address VARCHAR(255) UNIQUE NOT NULL,
  avatar_base64 TEXT,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- movies table
CREATE TABLE IF NOT EXISTS movies(
    id INT AUTO_INCREMENT PRIMARY KEY,
    tmdb_id INT NOT NULL,
    type ENUM('movie', 'tv') NOT NULL,
    title VARCHAR(255) NOT NULL,
    overview TEXT,
    poster_path VARCHAR(255),
    genres VARCHAR(255),
    user_id INT NOT NULL,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    -- foreign key
    FOREIGN KEY (user_id) REFERENCES users(id) on DELETE CASCADE
);

-- tags table
CREATE TABLE IF NOT EXISTS tags(
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE
);

-- movie_tags table
  CREATE TABLE IF NOT EXISTS movie_tags (
    movie_id INT NOT NULL,
    tag_id INT NOT NULL,
    PRIMARY KEY (movie_id, tag_id),
    FOREIGN KEY (movie_id) REFERENCES movies(id) ON DELETE CASCADE,
    FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
  );

  -- Create user_rankings table
CREATE TABLE IF NOT EXISTS user_rankings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  tmdb_id VARCHAR(255) NOT NULL,
  type ENUM('movie', 'tv') NOT NULL,
  rank_position INT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE KEY unique_ranking (user_id, tmdb_id, type)
);
-- user reviews table
CREATE TABLE IF NOT EXISTS user_reviews (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tmdb_id VARCHAR(255) NOT NULL,
  type ENUM('movie', 'tv') NOT NULL,
  user_id INT NOT NULL,
  rating INT NOT NULL,
  review_text TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- discussion_topics table
CREATE TABLE IF NOT EXISTS discussion_topics (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,               -- Link to the user who posted
    username VARCHAR(255) NOT NULL,     -- Store username directly for simplicity (or join in backend)
    title VARCHAR(255) NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE -- If user is deleted, their discussions are deleted
);

-- discussion_comments table
CREATE TABLE IF NOT EXISTS discussion_comments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    topic_id INT NOT NULL,                  -- Foreign key linking to discussion_topics
    user_id INT NOT NULL,                   -- User who posted the comment
    username VARCHAR(255) NOT NULL,         -- Store username for simpler display (can be denormalized for speed)
    comment_text TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (topic_id) REFERENCES discussion_topics(id) ON DELETE CASCADE, -- If topic is deleted, its comments are deleted
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- user_watchlists table
CREATE TABLE IF NOT EXISTS user_watchlists (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,                  -- Links to the user who owns this watchlist entry
    tmdb_id VARCHAR(255) NOT NULL,         -- TMDB ID of the movie/show
    type ENUM('movie', 'tv') NOT NULL,     -- 'movie' or 'tv'
    title VARCHAR(255) NOT NULL,           -- Store title for quick display
    poster_path VARCHAR(255),              -- Store poster path for quick display
    status ENUM('watching', 'finished', 'planned') NOT NULL DEFAULT 'planned', -- Watchlist status
    added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, -- When it was added/last updated
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE, -- If user is deleted, their watchlist items are deleted
    UNIQUE KEY unique_watchlist_item (user_id, tmdb_id, type) -- Prevent duplicate entries for the same item by the same user
);

--create search history table for recommendations help
CREATE TABLE IF NOT EXISTS search_history (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    query VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE movies_tmdb_cache (
  tmdb_id INT PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE tv_tmdb_cache (
  tmdb_id INT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);