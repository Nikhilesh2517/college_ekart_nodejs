const express = require('express');
const router = express.Router();
const { protect, verifyEmail } = require('../middleware/auth');
const { validate, messageValidation } = require('../middleware/validation');
const {
  getConversations,
  getMessages,
  sendMessage,
  markAsRead
} = require('../controllers/messageController');

router.use(protect);
router.use(verifyEmail);

router.get('/conversations', getConversations);
router.get('/:userId', getMessages);
router.post('/', validate(messageValidation), sendMessage);
router.put('/:conversationId/read', markAsRead);

module.exports = router;