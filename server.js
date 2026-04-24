const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
require('dotenv').config();

const app = require('./src/app');
const { initDatabase, testConnection } = require('./src/config/database');

const PORT = process.env.PORT || 5000;

// Create upload directories if they don't exist
const fs = require('fs');
const uploadDirs = ['./uploads', './uploads/products', './uploads/avatars'];
uploadDirs.forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

const startServer = async () => {
  try {
    await initDatabase();
    const isDatabaseConnected = await testConnection();
    if (!isDatabaseConnected) {
      throw new Error('Database connection test failed');
    }

    const server = app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
      console.log(`Environment: ${process.env.NODE_ENV}`);
      console.log(`API URL: http://localhost:${PORT}/api`);
    });

    server.on('error', (error) => {
      console.error('Failed to start server:', formatStartupError(error));
      process.exit(1);
    });
  } catch (error) {
    console.error('Failed to start server:', formatStartupError(error));
    process.exit(1);
  }
};

const formatStartupError = (error) => {
  if (error?.code === 'EADDRINUSE') {
    return `Port ${PORT} is already in use`;
  }

  if (error?.errors?.length) {
    return error.errors.map(item => item.message).join('; ');
  }

  return error?.message || error?.code || String(error);
};

startServer();
