-- setup_db.sql
-- Run this script as cinehub_user to set up the database and tables


CREATE DATABASE IF NOT EXISTS cinehub;
USE cinehub;


-- create users table
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(255) UNIQUE NOT NULL,
  password VARCHAR(255),
  address TEXT,
  avatar_base64 TEXT,
  role ENUM('user', 'admin') DEFAULT 'user',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create profiles table (for storing user profile data)
CREATE TABLE IF NOT EXISTS profiles (
  user_id INT PRIMARY KEY,
  username VARCHAR(255) NOT NULL,
  address TEXT,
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
  ai_rating float DEFAULT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS sessions (
  session_id VARCHAR(255) PRIMARY KEY,
  expires INT NOT NULL,
  data TEXT
);