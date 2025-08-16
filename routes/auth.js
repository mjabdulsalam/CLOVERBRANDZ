const express = require('express');
const router = express.Router();
const { dbOperations } = require('../database/connection');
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

    console.log('Registration attempt:', { email, role, brand_name });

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
    const existingUser = await dbOperations.findUserByEmail(email);
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'Email already registered'
      });
    }

    // Hash password
    const hashedPassword = await hashPassword(password);

    // Create user with proper password handling
    const user = await dbOperations.createUser({
      email: email.toLowerCase(),
      password: password, // Original password for fallback DB
      password_hash: hashedPassword, // Hashed password for main DB
      role,
      first_name,
      last_name,
      phone
    });

    console.log('User created:', { id: user.id, email: user.email, role: user.role });

    // If brand owner, create brand profile
    if (role === 'brand_owner') {
      const brand = await dbOperations.createBrand({
        user_id: user.id,
        brand_name,
        brand_bio,
        brand_concept,
        brand_niche,
        founded_year,
        country,
        city
      });

      console.log('Brand created:', { id: brand.id, brand_name });
      user.brand_id = brand.id;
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
      message: 'Server error during registration: ' + error.message
    });
  }
});

// User login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    console.log('Login attempt:', { email });

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required'
      });
    }

    // Find user
    const user = await dbOperations.findUserByEmail(email);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    if (!user.is_active) {
      return res.status(401).json({
        success: false,
        message: 'Account is deactivated'
      });
    }

    // Verify password (handle both fallback and regular DB)
    let isValidPassword = false;
    try {
      if (user.password_hash) {
        isValidPassword = await comparePassword(password, user.password_hash);
      } else {
        // For fallback database, the password is already hashed
        const fallbackDB = require('../database/fallback');
        isValidPassword = await fallbackDB.verifyPassword(password, user.password_hash);
      }
    } catch (error) {
      console.error('Password verification error:', error);
      return res.status(500).json({
        success: false,
        message: 'Authentication error'
      });
    }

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

    console.log('Login successful:', { id: user.id, email: user.email, role: user.role });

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
      message: 'Server error during login: ' + error.message
    });
  }
});

// Get current user profile
router.get('/profile', authenticateToken, async (req, res) => {
  try {
    const user = await dbOperations.findUserById(req.user.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      user: user
    });

  } catch (error) {
    console.error('Profile fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching profile: ' + error.message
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

// Health check endpoint
router.get('/health', (req, res) => {
  const { dbOperations } = require('../database/connection');
  res.json({
    success: true,
    database: dbOperations.getConnectionStatus(),
    timestamp: new Date().toISOString()
  });
});

module.exports = router;
