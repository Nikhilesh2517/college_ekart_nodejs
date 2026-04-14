const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { uploadAvatar } = require('../middleware/upload');
const {
  getProfile,
  updateProfile,
  updateAvatar,
  changePassword,
  getUserListings,
  getOrderHistory
} = require('../controllers/userController');

router.use(protect);

router.get('/profile', getProfile);
router.put('/profile', updateProfile);
router.post('/avatar', uploadAvatar, updateAvatar);
router.put('/password', changePassword);
router.get('/listings', getUserListings);
router.get('/orders', getOrderHistory);

module.exports = router;