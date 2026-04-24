const express = require('express');
const router = express.Router();
const { protect, verifyEmail } = require('../middleware/auth');
const { uploadProductImages } = require('../middleware/upload');
const { validate, productValidation } = require('../middleware/validation');
const {
  getMarketplaceStats,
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

router.get('/', getProducts);
router.get('/stats/summary', getMarketplaceStats);
router.get('/user/me', protect, verifyEmail, getUserProducts);
router.get('/saved/all', protect, verifyEmail, getSavedProducts);
router.post('/', protect, verifyEmail, uploadProductImages, validate(productValidation), createProduct);
router.put('/:id', protect, verifyEmail, updateProduct);
router.delete('/:id', protect, verifyEmail, deleteProduct);
router.post('/:id/save', protect, verifyEmail, saveProduct);
router.delete('/:id/save', protect, verifyEmail, unsaveProduct);
router.get('/:id', getProductById);

module.exports = router;
