const express = require('express');
const router = express.Router();

// Health check endpoint
router.get('/', (req, res) => {
  res.json({
    status: 'success',
    message: 'Serveur opérationnel',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
    version: '1.0.0'
  });
});

// Database health check (simplifié)
router.get('/db', (req, res) => {
  // Simulation pour le test
  res.json({
    status: 'success',
    database: 'MySQL',
    connected: true,
    message: 'Base de données connectée (simulation)'
  });
});

module.exports = router;
