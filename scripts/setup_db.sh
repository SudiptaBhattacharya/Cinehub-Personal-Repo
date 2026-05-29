#!/bin/bash

# setup_database.sh
# Automates the database setup for CineHub

echo "Setting up CineHub database..."

# Step 1: Create the user as root
echo "Creating cinehub_user as root..."
echo "Please run the following command and enter the MySQL root password:"
echo "mysql -u root -p < create_user.sql"
read -p "Press Enter after running the command above (or Ctrl+C to exit)..."

# Check if create_user.sql was successful by attempting to log in as cinehub_user
echo "Verifying cinehub_user creation..."
mysql -u cinehub_user -psecure_password -e "SELECT 1" 2>/dev/null
if [ $? -ne 0 ]; then
  echo "Error: Failed to verify cinehub_user. Ensure create_user.sql was executed successfully as root."
  exit 1
fi

# Step 2: Set up the database as cinehub_user
echo "Now setting up the database as cinehub_user (password: secure_password)..."
mysql -u cinehub_user -psecure_password cinehub < setup_db.sql

if [ $? -ne 0 ]; then
  echo "Error: Failed to set up the database. Please ensure create_user.sql was successful and check setup_db.sql."
  exit 1
fi

echo "Database setup completed successfully!"