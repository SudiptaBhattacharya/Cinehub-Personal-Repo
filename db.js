require('dotenv').config();
const mysql = require('mysql2/promise');
const fs = require('fs');

const sslConfig = process.env.DB_SSL === 'true'
  ? { ca: fs.readFileSync(process.env.DB_CA_PATH || 'ca.pem') }
  : undefined;

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  ssl: sslConfig
});

module.exports = pool;
