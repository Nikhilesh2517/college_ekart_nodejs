const { pool } = require('../config/database');

const normalizeProduct = (product) => {
  if (!product) {
    return product;
  }

  let images = [];

  if (Array.isArray(product.images)) {
    images = product.images;
  } else if (typeof product.images === 'string' && product.images.trim()) {
    try {
      images = JSON.parse(product.images);
    } catch (error) {
      images = [product.images];
    }
  }

  return {
    ...product,
    images,
    originalPrice: product.original_price,
    sellerName: product.seller_name,
    sellerId: product.seller_id ?? product.user_id,
    sellerRating: product.seller_rating,
    sellerEmail: product.seller_email,
    sellerAvatar: product.seller_avatar,
    sellerUniversity: product.seller_university,
    sellerVerified: Boolean(product.seller_verified),
    sellerMemberSince: product.seller_member_since,
    sellerSales: product.seller_sales,
    savedCount: product.saved_count,
  };
};

const getMarketplaceStats = async (req, res) => {
  try {
    const [[userStats], [listingStats], [tradeStats], [categoryRows]] = await Promise.all([
      pool.query('SELECT COUNT(*) as total FROM users'),
      pool.query('SELECT COUNT(*) as total FROM products WHERE status = "active"'),
      pool.query('SELECT COUNT(*) as total, COALESCE(SUM(amount), 0) as value FROM orders WHERE status = "completed"'),
      pool.query('SELECT category, COUNT(*) as total FROM products WHERE status = "active" GROUP BY category')
    ]);

    res.json({
      activeUsers: userStats[0].total,
      activeListings: listingStats[0].total,
      successfulTrades: tradeStats[0].total,
      moneySaved: Number(tradeStats[0].value || 0),
      categories: categoryRows.reduce((acc, row) => {
        acc[row.category] = row.total;
        return acc;
      }, {})
    });
  } catch (error) {
    console.error('Get marketplace stats error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

const getProducts = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 12,
      category,
      condition,
      minPrice,
      maxPrice,
      search,
      sort = 'newest'
    } = req.query;
    
    const offset = (page - 1) * limit;
    let query = `
      SELECT p.*, u.full_name as seller_name, u.rating as seller_rating,
             (SELECT COUNT(*) FROM saved_items WHERE product_id = p.id) as saved_count
      FROM products p
      JOIN users u ON p.user_id = u.id
      WHERE p.status = 'active'
    `;
    const params = [];
    
    if (category && category !== 'all') {
      query += ' AND p.category = ?';
      params.push(category);
    }
    
    if (condition) {
      query += ' AND p.`condition` = ?';
      params.push(condition);
    }
    
    if (minPrice) {
      query += ' AND p.price >= ?';
      params.push(minPrice);
    }
    
    if (maxPrice) {
      query += ' AND p.price <= ?';
      params.push(maxPrice);
    }
    
    if (search) {
      query += ' AND (p.title LIKE ? OR p.description LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }
    
    // Sorting
    switch (sort) {
      case 'price-low':
        query += ' ORDER BY p.price ASC';
        break;
      case 'price-high':
        query += ' ORDER BY p.price DESC';
        break;
      case 'rating':
        query += ' ORDER BY u.rating DESC';
        break;
      case 'newest':
      default:
        query += ' ORDER BY p.created_at DESC';
    }
    
    query += ' LIMIT ? OFFSET ?';
    params.push(parseInt(limit), offset);
    
    const [products] = await pool.query(query, params);
    
    // Get total count
    let countQuery = 'SELECT COUNT(*) as total FROM products p WHERE p.status = "active"';
    const countParams = [];
    
    if (category && category !== 'all') {
      countQuery += ' AND p.category = ?';
      countParams.push(category);
    }
    
    if (search) {
      countQuery += ' AND (p.title LIKE ? OR p.description LIKE ?)';
      countParams.push(`%${search}%`, `%${search}%`);
    }
    
    const [total] = await pool.query(countQuery, countParams);
    
    res.json({
      products: products.map(normalizeProduct),
      total: total[0].total,
      page: parseInt(page),
      totalPages: Math.ceil(total[0].total / limit)
    });
  } catch (error) {
    console.error('Get products error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

const getProductById = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Increment view count
    await pool.query('UPDATE products SET views = views + 1 WHERE id = ?', [id]);
    
    const [products] = await pool.query(
      `SELECT p.*, u.id as seller_id, u.full_name as seller_name, u.email as seller_email,
              u.rating as seller_rating, u.avatar as seller_avatar, u.university as seller_university,
              u.is_verified as seller_verified, u.created_at as seller_member_since,
              (SELECT COUNT(*) FROM orders WHERE seller_id = u.id AND status = "completed") as seller_sales,
              (SELECT COUNT(*) FROM saved_items WHERE product_id = p.id) as saved_count
       FROM products p
       JOIN users u ON p.user_id = u.id
       WHERE p.id = ?`,
      [id]
    );
    
    if (products.length === 0) {
      return res.status(404).json({ message: 'Product not found' });
    }
    
    res.json(normalizeProduct(products[0]));
  } catch (error) {
    console.error('Get product error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

const createProduct = async (req, res) => {
  const connection = await pool.getConnection();
  
  try {
    const {
      title,
      description,
      price,
      originalPrice,
      category,
      condition,
      location
    } = req.body;
    
    // Get image paths
    const images = req.files ? req.files.map(file => `/uploads/products/${file.filename}`) : [];
    
    const [result] = await connection.query(
      `INSERT INTO products (user_id, title, description, price, original_price, 
        category, \`condition\`, location, images)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [req.user.id, title, description, price, originalPrice, category, condition, location, JSON.stringify(images)]
    );
    
    const [newProduct] = await connection.query('SELECT * FROM products WHERE id = ?', [result.insertId]);
    
    res.status(201).json({
      message: 'Product created successfully',
      product: normalizeProduct(newProduct[0])
    });
  } catch (error) {
    console.error('Create product error:', error);
    res.status(500).json({ message: 'Server error' });
  } finally {
    connection.release();
  }
};

const updateProduct = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check ownership
    const [products] = await pool.query('SELECT user_id FROM products WHERE id = ?', [id]);
    if (products.length === 0) {
      return res.status(404).json({ message: 'Product not found' });
    }
    
    if (products[0].user_id !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to update this product' });
    }
    
    const updates = [];
    const params = [];
    
    const allowedUpdates = {
      title: 'title',
      description: 'description',
      price: 'price',
      originalPrice: 'original_price',
      category: 'category',
      condition: '`condition`',
      location: 'location',
      status: 'status'
    };

    Object.entries(allowedUpdates).forEach(([bodyKey, column]) => {
      if (Object.prototype.hasOwnProperty.call(req.body, bodyKey)) {
        updates.push(`${column} = ?`);
        params.push(req.body[bodyKey] === '' ? null : req.body[bodyKey]);
      }
    });
    
    if (updates.length > 0) {
      params.push(id);
      await pool.query(`UPDATE products SET ${updates.join(', ')} WHERE id = ?`, params);
    }
    
    const [updatedProduct] = await pool.query('SELECT * FROM products WHERE id = ?', [id]);
    
    res.json({
      message: 'Product updated successfully',
      product: normalizeProduct(updatedProduct[0])
    });
  } catch (error) {
    console.error('Update product error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

const deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check ownership
    const [products] = await pool.query('SELECT user_id FROM products WHERE id = ?', [id]);
    if (products.length === 0) {
      return res.status(404).json({ message: 'Product not found' });
    }
    
    if (products[0].user_id !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to delete this product' });
    }
    
    await pool.query('DELETE FROM products WHERE id = ?', [id]);
    
    res.json({ message: 'Product deleted successfully' });
  } catch (error) {
    console.error('Delete product error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

const getUserProducts = async (req, res) => {
  try {
    const [products] = await pool.query(
      'SELECT * FROM products WHERE user_id = ? ORDER BY created_at DESC',
      [req.user.id]
    );
    
    res.json(products.map(normalizeProduct));
  } catch (error) {
    console.error('Get user products error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

const saveProduct = async (req, res) => {
  try {
    const { id } = req.params;
    
    await pool.query(
      'INSERT INTO saved_items (user_id, product_id) VALUES (?, ?)',
      [req.user.id, id]
    );
    
    res.json({ message: 'Product saved successfully' });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ message: 'Product already saved' });
    }
    console.error('Save product error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

const unsaveProduct = async (req, res) => {
  try {
    const { id } = req.params;
    
    await pool.query(
      'DELETE FROM saved_items WHERE user_id = ? AND product_id = ?',
      [req.user.id, id]
    );
    
    res.json({ message: 'Product removed from saved' });
  } catch (error) {
    console.error('Unsave product error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

const getSavedProducts = async (req, res) => {
  try {
    const [products] = await pool.query(
      `SELECT p.* FROM products p
       JOIN saved_items s ON p.id = s.product_id
       WHERE s.user_id = ?
       ORDER BY s.created_at DESC`,
      [req.user.id]
    );
    
    res.json(products.map(normalizeProduct));
  } catch (error) {
    console.error('Get saved products error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = {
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
};
