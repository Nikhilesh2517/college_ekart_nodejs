const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const { protect, verifyEmail } = require('../middleware/auth');
const { validate } = require('../middleware/validation');
const { createReport } = require('../controllers/reportController');

router.use(protect);
router.use(verifyEmail);

router.post(
  '/',
  validate([
    body('productId').isInt().withMessage('Product is required'),
    body('reason').trim().notEmpty().withMessage('Reason is required').isLength({ max: 100 }),
    body('description').optional().trim().isLength({ max: 2000 })
  ]),
  createReport
);

module.exports = router;
