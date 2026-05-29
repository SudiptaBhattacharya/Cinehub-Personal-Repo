-- creating user
-- running this script as root to create cinehub_user and grant privileges
CREATE DATABASE IF NOT EXISTS cinehub;

CREATE USER IF NOT EXISTS 'cinehub_user'@'localhost' IDENTIFIED BY 'cinehub_password';

GRANT ALL PRIVILEGES ON cinehub.* TO 'cinehub_user'@'localhost';

FLUSH PRIVILEGES;


