const { pool } = require('../config/database');

const normalizeOrder = (order) => {
  let productImages = [];

  if (Array.isArray(order.product_images)) {
    productImages = order.product_images;
  } else if (typeof order.product_images === 'string' && order.product_images.trim()) {
    try {
      productImages = JSON.parse(order.product_images);
    } catch (error) {
      productImages = [order.product_images];
    }
  }

  return {
    ...order,
    productImages,
    productTitle: order.product_title,
    sellerName: order.seller_name,
    sellerEmail: order.seller_email,
    otherPartyName: order.other_party_name,
  };
};

const createOrder = async (req, res) => {
  const connection = await pool.getConnection();
  
  try {
    const { productId, meetupLocation, meetupTime } = req.body;
    
    // Get product details
    const [products] = await connection.query(
      'SELECT user_id, price, title FROM products WHERE id = ? AND status = "active"',
      [productId]
    );
    
    if (products.length === 0) {
      return res.status(404).json({ message: 'Product not found or not available' });
    }
    
    if (products[0].user_id === req.user.id) {
      return res.status(400).json({ message: 'Cannot buy your own product' });
    }
    
    // Create order
    const [result] = await connection.query(
      `INSERT INTO orders (product_id, buyer_id, seller_id, amount, meetup_location, meetup_time)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [productId, req.user.id, products[0].user_id, products[0].price, meetupLocation, meetupTime]
    );
    
    // Update product status
    await connection.query('UPDATE products SET status = "sold" WHERE id = ?', [productId]);
    
    const [newOrder] = await connection.query(
      `SELECT o.*, p.title as product_title, p.images as product_images,
              u.full_name as seller_name, u.email as seller_email
       FROM orders o
       JOIN products p ON o.product_id = p.id
       JOIN users u ON o.seller_id = u.id
       WHERE o.id = ?`,
      [result.insertId]
    );
    
    res.status(201).json({
      message: 'Order created successfully',
      order: normalizeOrder(newOrder[0])
    });
  } catch (error) {
    console.error('Create order error:', error);
    res.status(500).json({ message: 'Server error' });
  } finally {
    connection.release();
  }
};

const getMyOrders = async (req, res) => {
  try {
    const [orders] = await pool.query(
      `SELECT o.*, p.title as product_title, p.images as product_images,
              CASE 
                WHEN o.buyer_id = ? THEN u.full_name
                ELSE NULL
              END as other_party_name
       FROM orders o
       JOIN products p ON o.product_id = p.id
       JOIN users u ON CASE 
         WHEN o.buyer_id = ? THEN o.seller_id
         ELSE o.buyer_id
       END = u.id
       WHERE o.buyer_id = ? OR o.seller_id = ?
       ORDER BY o.created_at DESC`,
      [req.user.id, req.user.id, req.user.id, req.user.id]
    );
    
    res.json(orders.map(normalizeOrder));
  } catch (error) {
    console.error('Get orders error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

const updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    
    // Check authorization
    const [orders] = await pool.query(
      'SELECT buyer_id, seller_id FROM orders WHERE id = ?',
      [id]
    );
    
    if (orders.length === 0) {
      return res.status(404).json({ message: 'Order not found' });
    }
    
    const order = orders[0];
    if (order.buyer_id !== req.user.id && order.seller_id !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    
    await pool.query('UPDATE orders SET status = ? WHERE id = ?', [status, id]);
    
    res.json({ message: 'Order status updated successfully' });
  } catch (error) {
    console.error('Update order error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

const confirmOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const { userType } = req.body; // 'buyer' or 'seller'
    
    const [orders] = await pool.query('SELECT buyer_id, seller_id, buyer_confirmed, seller_confirmed FROM orders WHERE id = ?', [id]);
    
    if (orders.length === 0) {
      return res.status(404).json({ message: 'Order not found' });
    }
    
    const order = orders[0];
    let updateQuery = '';
    
    if (userType === 'buyer' && order.buyer_id === req.user.id) {
      updateQuery = 'UPDATE orders SET buyer_confirmed = TRUE WHERE id = ?';
    } else if (userType === 'seller' && order.seller_id === req.user.id) {
      updateQuery = 'UPDATE orders SET seller_confirmed = TRUE WHERE id = ?';
    } else {
      return res.status(403).json({ message: 'Not authorized' });
    }
    
    await pool.query(updateQuery, [id]);
    
    // Check if both confirmed
    const [updatedOrder] = await pool.query('SELECT buyer_confirmed, seller_confirmed FROM orders WHERE id = ?', [id]);
    
    if (updatedOrder[0].buyer_confirmed && updatedOrder[0].seller_confirmed) {
      await pool.query('UPDATE orders SET status = "completed" WHERE id = ?', [id]);
    }
    
    res.json({ message: 'Order confirmed successfully' });
  } catch (error) {
    console.error('Confirm order error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = {
  createOrder,
  getMyOrders,
  updateOrderStatus,
  confirmOrder
};
