const { pool } = require('../config/database');

const createReport = async (req, res) => {
  try {
    const { productId, reason, description } = req.body;

    const [products] = await pool.query('SELECT id FROM products WHERE id = ?', [productId]);
    if (products.length === 0) {
      return res.status(404).json({ message: 'Product not found' });
    }

    await pool.query(
      'INSERT INTO reports (reporter_id, product_id, reason, description) VALUES (?, ?, ?, ?)',
      [req.user.id, productId, reason.trim(), description?.trim() || null]
    );

    res.status(201).json({ message: 'Report submitted successfully' });
  } catch (error) {
    console.error('Create report error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = {
  createReport
};
