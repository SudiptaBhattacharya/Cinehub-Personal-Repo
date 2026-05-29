USE cinehub;

SET @exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = 'cinehub' AND TABLE_NAME = 'movies' AND COLUMN_NAME = 'genres');
SET @query = IF(@exists = 0, 'ALTER TABLE movies ADD COLUMN genres VARCHAR(255) DEFAULT ''''', 'SELECT ''Column already exists''');
PREPARE stmt FROM @query;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;