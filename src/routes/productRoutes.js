const express = require('express');
const router = express.Router();
const { protect, verifyEmail } = require('../middleware/auth');
const { uploadProductImages } = require('../middleware/upload');
const { validate, productValidation } = require('../middleware/validation');
const {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  getUserProducts,
  saveProduct,
  unsaveProduct,
  getSavedProducts
} = require('../controllers/productController');

// Public routes
router.get('/', getProducts);
router.get('/:id', getProductById);

// Protected routes
router.use(protect);
router.use(verifyEmail);

router.post('/', uploadProductImages, validate(productValidation), createProduct);
router.put('/:id', updateProduct);
router.delete('/:id', deleteProduct);
router.get('/user/me', getUserProducts);
router.post('/:id/save', saveProduct);
router.delete('/:id/save', unsaveProduct);
router.get('/saved/all', getSavedProducts);

module.exports = router;