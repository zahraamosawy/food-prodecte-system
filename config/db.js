require("dotenv").config();
const { Pool } = require('pg');

// Track if the default pool is still active
let defaultPool = null;

// Create a connection pool to the default postgres database to create our database
const getDefaultPool = () => {
  if (!defaultPool) {
    defaultPool = new Pool({
      user: process.env.DB_USER || 'postgres',
      host: process.env.DB_HOST || 'localhost',
      database: 'postgres', // Connect to default postgres database
      password: process.env.DB_PASSWORD || '12345',
      port: process.env.DB_PORT || 5432,
    });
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
    if (defaultPool && !isDatabaseInitialized) {
      try {
        await defaultPool.end();
        defaultPool = null;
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

// Create tables in the database
const createTables = async () => {
  const fs = require('fs');
  const path = require('path');

  try {
    const schemaPath = path.join(__dirname, 'schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf8');
    await pool.query(schema);
    console.log('Database tables created successfully');
  } catch (err) {
    if (err.code !== '42P07') { // 42P07 is the error code for "relation already exists"
      console.error('Error creating tables:', err);
      throw err;
    }
  }
};

// Initialize database on startup
const initializeOnce = async () => {
  if (isInitialized) return;

  try {
    await createDatabase();
    await createTables();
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

// Export the pool with query function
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
