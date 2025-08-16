const express = require('express');
const router = express.Router();
const { dbOperations } = require('../database/connection');

// Health check endpoint
router.get('/health', (req, res) => {
  const status = dbOperations.getConnectionStatus();
  
  res.json({
    success: true,
    status: 'Server is running',
    timestamp: new Date().toISOString(),
    database: status,
    environment: process.env.NODE_ENV || 'development',
    version: '1.0.0'
  });
});

// Debug info endpoint
router.get('/info', (req, res) => {
  const status = dbOperations.getConnectionStatus();
  
  res.json({
    success: true,
    server: {
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      version: process.version
    },
    database: status,
    endpoints: [
      'GET /api/debug/health',
      'GET /api/debug/info',
      'POST /api/auth/register',
      'POST /api/auth/login',
      'GET /api/auth/profile',
      'POST /api/auth/logout',
      'GET /api/auth/verify'
    ]
  });
});

module.exports = router;
