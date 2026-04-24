const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const { createContactMessage } = require('../controllers/contactController');
const { validate } = require('../middleware/validation');

router.post(
  '/',
  validate([
    body('name').trim().notEmpty().withMessage('Name is required').isLength({ max: 100 }),
    body('email').isEmail().withMessage('Please provide a valid email').normalizeEmail(),
    body('subject').trim().notEmpty().withMessage('Subject is required').isLength({ max: 200 }),
    body('message').trim().isLength({ min: 20 }).withMessage('Message must be at least 20 characters')
  ]),
  createContactMessage
);

module.exports = router;
