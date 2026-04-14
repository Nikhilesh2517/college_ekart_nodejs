const { pool } = require('../config/database');

const getConversations = async (req, res) => {
  try {
    const [conversations] = await pool.query(
      `SELECT
        CASE WHEN m.sender_id = ? THEN m.receiver_id ELSE m.sender_id END AS other_user_id,
        u.full_name AS other_user_name,
        u.avatar AS other_user_avatar,
        MAX(m.created_at) AS last_message_time,
        SUM(CASE WHEN m.receiver_id = ? AND m.is_read = FALSE THEN 1 ELSE 0 END) AS unread_count
      FROM messages m
      JOIN users u
        ON u.id = CASE WHEN m.sender_id = ? THEN m.receiver_id ELSE m.sender_id END
      WHERE m.sender_id = ? OR m.receiver_id = ?
      GROUP BY other_user_id, u.full_name, u.avatar
      ORDER BY last_message_time DESC`,
      [req.user.id, req.user.id, req.user.id, req.user.id, req.user.id]
    );

    const conversationDetails = await Promise.all(
      conversations.map(async (conversation) => {
        const [lastMessageRows] = await pool.query(
          `SELECT id, message, product_id, created_at
           FROM messages
           WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)
           ORDER BY created_at DESC, id DESC
           LIMIT 1`,
          [req.user.id, conversation.other_user_id, conversation.other_user_id, req.user.id]
        );

        return {
          ...conversation,
          unread_count: Number(conversation.unread_count || 0),
          last_message: lastMessageRows[0]?.message || '',
          last_message_id: lastMessageRows[0]?.id || null,
          product_id: lastMessageRows[0]?.product_id || null,
        };
      })
    );

    res.json(conversationDetails);
  } catch (error) {
    console.error('Get conversations error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

const getMessages = async (req, res) => {
  try {
    const { userId } = req.params;
    
    // Mark messages as read
    await pool.query(
      'UPDATE messages SET is_read = TRUE WHERE sender_id = ? AND receiver_id = ? AND is_read = FALSE',
      [userId, req.user.id]
    );
    
    const [messages] = await pool.query(
      `SELECT m.*, u.full_name as sender_name, u.avatar as sender_avatar
       FROM messages m
       JOIN users u ON m.sender_id = u.id
       WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)
       ORDER BY created_at ASC`,
      [req.user.id, userId, userId, req.user.id]
    );
    
    res.json(messages);
  } catch (error) {
    console.error('Get messages error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

const sendMessage = async (req, res) => {
  try {
    const { receiverId, message, productId } = req.body;
    
    const [result] = await pool.query(
      'INSERT INTO messages (sender_id, receiver_id, product_id, message) VALUES (?, ?, ?, ?)',
      [req.user.id, receiverId, productId || null, message]
    );
    
    const [newMessage] = await pool.query(
      `SELECT m.*, u.full_name as sender_name, u.avatar as sender_avatar
       FROM messages m
       JOIN users u ON m.sender_id = u.id
       WHERE m.id = ?`,
      [result.insertId]
    );
    
    res.status(201).json({
      message: 'Message sent successfully',
      data: newMessage[0],
      conversationId: receiverId
    });
  } catch (error) {
    console.error('Send message error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

const markAsRead = async (req, res) => {
  try {
    const { conversationId } = req.params;
    
    await pool.query(
      'UPDATE messages SET is_read = TRUE WHERE sender_id = ? AND receiver_id = ? AND is_read = FALSE',
      [conversationId, req.user.id]
    );
    
    res.json({ message: 'Messages marked as read' });
  } catch (error) {
    console.error('Mark as read error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = {
  getConversations,
  getMessages,
  sendMessage,
  markAsRead
};
