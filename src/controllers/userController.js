const bcrypt = require('bcryptjs');
const { pool } = require('../config/database');

const getProfile = async (req, res) => {
  try {
    const [users] = await pool.query(
      `SELECT id, full_name, email, university, course, student_id, year_of_study, 
              phone, location, avatar, rating, is_verified, created_at
       FROM users WHERE id = ?`,
      [req.user.id]
    );
    
    // Get stats
    const [listings] = await pool.query(
      'SELECT COUNT(*) as total FROM products WHERE user_id = ?',
      [req.user.id]
    );
    
    const [sales] = await pool.query(
      'SELECT COUNT(*) as total FROM orders WHERE seller_id = ? AND status = "completed"',
      [req.user.id]
    );
    
    const user = users[0];
    user.stats = {
      listings: listings[0].total,
      sales: sales[0].total
    };
    
    res.json(user);
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

const updateProfile = async (req, res) => {
  try {
    const { full_name, phone, location, university, course, student_id, year_of_study } = req.body;
    
    const updates = [];
    const params = [];
    
    if (Object.prototype.hasOwnProperty.call(req.body, 'full_name') && !String(full_name || '').trim()) {
      return res.status(400).json({ message: 'Full name is required' });
    }
    if (Object.prototype.hasOwnProperty.call(req.body, 'full_name')) {
      updates.push('full_name = ?');
      params.push(String(full_name).trim());
    }
    if (Object.prototype.hasOwnProperty.call(req.body, 'phone')) {
      updates.push('phone = ?');
      params.push(phone || null);
    }
    if (Object.prototype.hasOwnProperty.call(req.body, 'location')) {
      updates.push('location = ?');
      params.push(location || null);
    }
    if (Object.prototype.hasOwnProperty.call(req.body, 'university')) {
      updates.push('university = ?');
      params.push(university || null);
    }
    if (Object.prototype.hasOwnProperty.call(req.body, 'course')) {
      updates.push('course = ?');
      params.push(course || null);
    }
    if (Object.prototype.hasOwnProperty.call(req.body, 'student_id')) {
      updates.push('student_id = ?');
      params.push(student_id || null);
    }
    if (Object.prototype.hasOwnProperty.call(req.body, 'year_of_study')) {
      updates.push('year_of_study = ?');
      params.push(year_of_study || null);
    }
    
    if (updates.length > 0) {
      params.push(req.user.id);
      await pool.query(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, params);
    }
    
    const [updatedUser] = await pool.query(
      `SELECT id, full_name, email, university, course, student_id, year_of_study,
              phone, location, avatar, rating, is_verified, created_at
       FROM users WHERE id = ?`,
      [req.user.id]
    );
    
    res.json({
      message: 'Profile updated successfully',
      user: updatedUser[0]
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

const updateAvatar = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }
    
    const avatarUrl = `/uploads/avatars/${req.file.filename}`;
    
    await pool.query('UPDATE users SET avatar = ? WHERE id = ?', [avatarUrl, req.user.id]);
    
    res.json({
      message: 'Avatar updated successfully',
      avatar: avatarUrl
    });
  } catch (error) {
    console.error('Update avatar error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

const changePassword = async (req, res) => {
  try {
    const { oldPassword, newPassword } = req.body;
    
    const [users] = await pool.query('SELECT password FROM users WHERE id = ?', [req.user.id]);
    
    const isValid = await bcrypt.compare(oldPassword, users[0].password);
    if (!isValid) {
      return res.status(400).json({ message: 'Current password is incorrect' });
    }
    
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await pool.query('UPDATE users SET password = ? WHERE id = ?', [hashedPassword, req.user.id]);
    
    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

const getUserListings = async (req, res) => {
  try {
    const [products] = await pool.query(
      'SELECT * FROM products WHERE user_id = ? ORDER BY created_at DESC',
      [req.user.id]
    );
    
    res.json(products);
  } catch (error) {
    console.error('Get listings error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

const getOrderHistory = async (req, res) => {
  try {
    const [orders] = await pool.query(
      `SELECT o.*, p.title as product_title, p.images as product_images,
              u.full_name as seller_name
       FROM orders o
       JOIN products p ON o.product_id = p.id
       JOIN users u ON o.seller_id = u.id
       WHERE o.buyer_id = ?
       ORDER BY o.created_at DESC`,
      [req.user.id]
    );
    
    res.json(orders);
  } catch (error) {
    console.error('Get orders error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = {
  getProfile,
  updateProfile,
  updateAvatar,
  changePassword,
  getUserListings,
  getOrderHistory
};
