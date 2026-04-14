const express = require('express');
const router = express.Router();
const { protect, verifyEmail } = require('../middleware/auth');
const {
  createOrder,
  getMyOrders,
  updateOrderStatus,
  confirmOrder
} = require('../controllers/orderController');

router.use(protect);
router.use(verifyEmail);

router.post('/', createOrder);
router.get('/', getMyOrders);
router.put('/:id/status', updateOrderStatus);
router.put('/:id/confirm', confirmOrder);

module.exports = router;