require("dotenv").config();
const { Pool } = require('pg');

// Track if default pool is still active
let defaultPool = null;
let isDefaultPoolClosed = true;

// Create a connection pool to the default postgres database to create our database
const getDefaultPool = () => {
  if (!defaultPool || isDefaultPoolClosed) {
    defaultPool = new Pool({
      user: process.env.DB_USER || 'postgres',
      host: process.env.DB_HOST || 'localhost',
      database: 'postgres', // Connect to default postgres database
      password: process.env.DB_PASSWORD || '12345',
      port: process.env.DB_PORT || 5432,
    });
    isDefaultPoolClosed = false;
  }
  return defaultPool;
};

// Track if database has been initialized
let isDatabaseInitialized = false;

// Create the application database if it doesn't exist
const createDatabase = async () => {
  if (isDatabaseInitialized) return;

  try {
    const pool = getDefaultPool();
    await pool.query(`CREATE DATABASE ${process.env.DB_NAME || 'foodproduct'}`);
    console.log(`Database ${process.env.DB_NAME || 'foodproduct'} created successfully`);
  } catch (err) {
    // If the database already exists, we'll get an error, which is fine
    if (err.code !== '42P04') { // 42P04 is the error code for "database already exists"
      console.error('Error creating database:', err);
      throw err;
    }
  } finally {
    // Close the default pool connection only if not already closed
    if (defaultPool && !isDefaultPoolClosed) {
      try {
        await defaultPool.end();
        isDefaultPoolClosed = true;
        isDatabaseInitialized = true;
      } catch (endErr) {
        // Ignore errors if pool is already closed
        if (!endErr.message.includes('Called end on pool more than once')) {
          console.error('Error closing default pool:', endErr);
        }
      }
    }
  }
};

// Create a connection pool to our application database
const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'foodproduct',
  password: process.env.DB_PASSWORD || '12345',
  port: process.env.DB_PORT || 5432,
});

// Track if initialization has been completed
let isInitialized = false;

// Initialize database on startup
const initializeOnce = async () => {
  if (isInitialized) return;

  try {
    await createDatabase();
    isInitialized = true;
    console.log('Database connection initialized successfully');
  } catch (err) {
    console.error('Error initializing application:', err);
  }
};

// Initialize once when module is loaded
initializeOnce();

// Handle connection errors
pool.on('error', (err) => {
  console.error('PG Pool error:', err);
});

// Export pool with query function
module.exports = {
  query: async (text, params) => {
    try {
      // Ensure database is initialized before running queries
      await initializeOnce();
      return await pool.query(text, params);
    } catch (err) {
      console.error('Database query error:', err);
      throw err;
    }
  }
};