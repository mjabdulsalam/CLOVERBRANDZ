const express = require('express');
const router = express.Router();
const { query } = require('../database/connection');
const { 
  generateToken, 
  hashPassword, 
  comparePassword,
  authenticateToken 
} = require('../middleware/auth');

// User registration
router.post('/register', async (req, res) => {
  try {
    const { 
      email, 
      password, 
      role, 
      first_name, 
      last_name, 
      phone,
      // Brand-specific fields (if role is brand_owner)
      brand_name,
      brand_bio,
      brand_concept,
      brand_niche,
      founded_year,
      country,
      city
    } = req.body;

    // Validation
    if (!email || !password || !role || !first_name || !last_name) {
      return res.status(400).json({
        success: false,
        message: 'All required fields must be provided'
      });
    }

    if (!['brand_owner', 'buyer'].includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid role. Must be either "brand_owner" or "buyer"'
      });
    }

    if (role === 'brand_owner' && !brand_name) {
      return res.status(400).json({
        success: false,
        message: 'Brand name is required for brand owners'
      });
    }

    // Check if user already exists
    const existingUser = await query(
      'SELECT id FROM users WHERE email = $1',
      [email.toLowerCase()]
    );

    if (existingUser.rows.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Email already registered'
      });
    }

    // Hash password
    const hashedPassword = await hashPassword(password);

    // Create user
    const userResult = await query(
      `INSERT INTO users (email, password_hash, role, first_name, last_name, phone) 
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, email, role, first_name, last_name`,
      [email.toLowerCase(), hashedPassword, role, first_name, last_name, phone]
    );

    const user = userResult.rows[0];

    // If brand owner, create brand profile
    if (role === 'brand_owner') {
      const brandResult = await query(
        `INSERT INTO brands (user_id, brand_name, brand_bio, brand_concept, brand_niche, founded_year, country, city) 
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
        [user.id, brand_name, brand_bio, brand_concept, brand_niche, founded_year, country, city]
      );

      // Create brand wallet
      await query(
        'INSERT INTO brand_wallets (brand_id) VALUES ($1)',
        [brandResult.rows[0].id]
      );

      user.brand_id = brandResult.rows[0].id;
    }

    // Generate token
    const token = generateToken(user);

    // Set cookie
    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    });

    res.status(201).json({
      success: true,
      message: 'Registration successful',
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        first_name: user.first_name,
        last_name: user.last_name,
        brand_id: user.brand_id
      },
      token
    });

  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during registration'
    });
  }
});

// User login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required'
      });
    }

    // Find user
    const result = await query(
      `SELECT u.*, b.id as brand_id, b.brand_name 
       FROM users u 
       LEFT JOIN brands b ON u.id = b.user_id 
       WHERE u.email = $1`,
      [email.toLowerCase()]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    const user = result.rows[0];

    if (!user.is_active) {
      return res.status(401).json({
        success: false,
        message: 'Account is deactivated'
      });
    }

    // Verify password
    const isValidPassword = await comparePassword(password, user.password_hash);

    if (!isValidPassword) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    // Generate token
    const token = generateToken(user);

    // Set cookie
    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    });

    res.json({
      success: true,
      message: 'Login successful',
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        first_name: user.first_name,
        last_name: user.last_name,
        brand_id: user.brand_id,
        brand_name: user.brand_name
      },
      token
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during login'
    });
  }
});

// Get current user profile
router.get('/profile', authenticateToken, async (req, res) => {
  try {
    const result = await query(
      `SELECT u.id, u.email, u.role, u.first_name, u.last_name, u.phone, u.is_verified,
              b.id as brand_id, b.brand_name, b.brand_logo_url, b.seller_score
       FROM users u 
       LEFT JOIN brands b ON u.id = b.user_id 
       WHERE u.id = $1`,
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      user: result.rows[0]
    });

  } catch (error) {
    console.error('Profile fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching profile'
    });
  }
});

// Logout
router.post('/logout', (req, res) => {
  res.clearCookie('token');
  res.json({
    success: true,
    message: 'Logged out successfully'
  });
});

// Verify token endpoint
router.get('/verify', authenticateToken, (req, res) => {
  res.json({
    success: true,
    user: req.user
  });
});

module.exports = router;
