const { body, validationResult } = require('express-validator');

const validate = (validations) => {
  return async (req, res, next) => {
    await Promise.all(validations.map(validation => validation.run(req)));
    
    const errors = validationResult(req);
    if (errors.isEmpty()) {
      return next();
    }
    
    res.status(400).json({
      message: 'Validation failed',
      errors: errors.array()
    });
  };
};

// Auth validations
const registerValidation = [
  body('fullName')
    .trim()
    .notEmpty()
    .withMessage('Full name is required')
    .bail()
    .isLength({ min: 2, max: 100 })
    .withMessage('Full name must be between 2 and 100 characters'),
  body('email').isEmail().withMessage('Please provide a valid email').normalizeEmail(),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
  body('university').optional().trim(),
  body('course').optional().trim(),
  body('studentId').optional().trim(),
];

const loginValidation = [
  body('email').isEmail().withMessage('Please provide a valid email'),
  body('password').notEmpty().withMessage('Password is required'),
];

// Product validations
const productValidation = [
  body('title')
    .trim()
    .notEmpty()
    .withMessage('Title is required')
    .bail()
    .isLength({ min: 3, max: 200 })
    .withMessage('Title must be between 3 and 200 characters'),
  body('description').optional().trim().isLength({ max: 2000 }),
  body('price')
    .notEmpty()
    .withMessage('Price is required')
    .bail()
    .isFloat({ min: 0.01 })
    .withMessage('Price must be a positive number'),
  body('originalPrice')
    .optional({ nullable: true, checkFalsy: true })
    .isFloat({ min: 0.01 })
    .withMessage('Original price must be a positive number'),
  body('category').optional().trim(),
  body('condition')
    .notEmpty()
    .withMessage('Condition is required')
    .bail()
    .isIn(['Like New', 'Excellent', 'Good', 'Fair'])
    .withMessage('Invalid condition'),
  body('location').optional().trim(),
];

// Message validation
const messageValidation = [
  body('receiverId').isInt().withMessage('Receiver ID is required'),
  body('message').trim().notEmpty().withMessage('Message cannot be empty').isLength({ max: 1000 }),
  body('productId').optional().isInt(),
];

module.exports = {
  validate,
  registerValidation,
  loginValidation,
  productValidation,
  messageValidation
};
