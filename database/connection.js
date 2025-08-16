const { Pool } = require('pg');
const fallbackDB = require('./fallback');
require('dotenv').config();

// Database connection configuration
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'cloverbrandz',
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

let dbConnected = false;
let usingFallback = false;

// Test database connection
pool.on('connect', () => {
  console.log('✅ Database connected successfully');
  dbConnected = true;
});

pool.on('error', (err) => {
  console.error('❌ Database connection error:', err.message);
  dbConnected = false;
  
  if (!usingFallback) {
    console.log('🔄 Switching to fallback in-memory database for development');
    usingFallback = true;
    // Seed demo data when using fallback
    fallbackDB.seedDemoData();
  }
});

// Test initial connection
async function testConnection() {
  try {
    await pool.query('SELECT NOW()');
    dbConnected = true;
    console.log('✅ Database connection test successful');
  } catch (error) {
    console.log('⚠️ Database not available, using fallback in-memory storage');
    dbConnected = false;
    usingFallback = true;
    await fallbackDB.seedDemoData();
  }
}

// Helper function to execute queries with fallback
const query = async (text, params) => {
  if (!dbConnected || usingFallback) {
    // Use fallback for common queries
    console.log('🔄 Using fallback database for query:', text.substring(0, 50) + '...');
    throw new Error('Fallback database - use specific methods');
  }

  const start = Date.now();
  try {
    const res = await pool.query(text, params);
    const duration = Date.now() - start;
    console.log(`🔍 Query executed in ${duration}ms:`, { text: text.substring(0, 50) + '...', duration, rows: res.rowCount });
    return res;
  } catch (error) {
    console.error('❌ Database query error:', error);
    throw error;
  }
};

// Helper function to get a client from the pool
const getClient = async () => {
  if (!dbConnected || usingFallback) {
    throw new Error('Database not available - using fallback');
  }
  return await pool.connect();
};

// Specific database operations with fallback
const dbOperations = {
  // User operations
  async createUser(userData) {
    if (usingFallback || !dbConnected) {
      // For fallback DB, pass the original password
      return await fallbackDB.createUser({
        ...userData,
        password: userData.password || userData.password_hash
      });
    }
    
    try {
      const result = await query(
        `INSERT INTO users (email, password_hash, role, first_name, last_name, phone) 
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, email, role, first_name, last_name`,
        [userData.email, userData.password_hash, userData.role, userData.first_name, userData.last_name, userData.phone]
      );
      return result.rows[0];
    } catch (error) {
      console.log('Falling back to in-memory storage for user creation');
      usingFallback = true;
      // For fallback DB, pass the original password
      return await fallbackDB.createUser({
        ...userData,
        password: userData.password || userData.password_hash
      });
    }
  },

  async findUserByEmail(email) {
    if (usingFallback || !dbConnected) {
      return await fallbackDB.findUserByEmail(email);
    }
    
    try {
      const result = await query(
        `SELECT u.*, b.id as brand_id, b.brand_name 
         FROM users u 
         LEFT JOIN brands b ON u.id = b.user_id 
         WHERE u.email = $1`,
        [email.toLowerCase()]
      );
      return result.rows[0] || null;
    } catch (error) {
      console.log('Falling back to in-memory storage for user lookup');
      usingFallback = true;
      return await fallbackDB.findUserByEmail(email);
    }
  },

  async findUserById(id) {
    if (usingFallback || !dbConnected) {
      return await fallbackDB.findUserById(id);
    }
    
    try {
      const result = await query(
        `SELECT u.id, u.email, u.role, u.first_name, u.last_name, u.phone, u.is_verified, u.is_active,
                b.id as brand_id, b.brand_name, b.brand_logo_url, b.seller_score
         FROM users u 
         LEFT JOIN brands b ON u.id = b.user_id 
         WHERE u.id = $1`,
        [id]
      );
      return result.rows[0] || null;
    } catch (error) {
      console.log('Falling back to in-memory storage for user lookup by ID');
      usingFallback = true;
      const user = await fallbackDB.findUserById(id);
      if (user && user.role === 'brand_owner') {
        const brand = await fallbackDB.findBrandByUserId(id);
        if (brand) {
          user.brand_id = brand.id;
          user.brand_name = brand.brand_name;
          user.brand_logo_url = brand.brand_logo_url;
          user.seller_score = brand.seller_score;
        }
      }
      return user;
    }
  },

  // Brand operations
  async createBrand(brandData) {
    if (usingFallback || !dbConnected) {
      return await fallbackDB.createBrand(brandData);
    }
    
    try {
      const result = await query(
        `INSERT INTO brands (user_id, brand_name, brand_bio, brand_concept, brand_niche, founded_year, country, city) 
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
        [brandData.user_id, brandData.brand_name, brandData.brand_bio, brandData.brand_concept, brandData.brand_niche, brandData.founded_year, brandData.country, brandData.city]
      );
      return result.rows[0];
    } catch (error) {
      console.log('Falling back to in-memory storage for brand creation');
      usingFallback = true;
      return await fallbackDB.createBrand(brandData);
    }
  },

  // Health check
  isUsingFallback() {
    return usingFallback;
  },

  getConnectionStatus() {
    return {
      connected: dbConnected,
      usingFallback: usingFallback,
      stats: usingFallback ? fallbackDB.getStats() : null
    };
  }
};

// Initialize connection test
testConnection();

module.exports = {
  pool,
  query,
  getClient,
  dbOperations,
  isUsingFallback: () => usingFallback
};
