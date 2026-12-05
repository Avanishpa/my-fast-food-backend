
const express = require('express');
const pool = require('../config/db');
const verifyAdmin = require('../middleware/auth');

const router = express.Router();

// Add Product
router.post('/', verifyAdmin, async (req, res) => {
  try {
    const { name, purchase_price, selling_price, stock, unit } = req.body;

    if (!name || selling_price == null) {
      return res.status(400).json({
        success: false,
        message: 'Product name and selling price required'
      });
    }

    const result = await pool.query(
      `INSERT INTO products
       (name, purchase_price, selling_price, stock, unit)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [name, purchase_price || 0, selling_price, stock || 0, unit || 'pcs']
    );

    res.status(201).json({
      success: true,
      message: 'Product added successfully',
      product: result.rows[0]
    });

  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get All Products
router.get('/', verifyAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM products ORDER BY id DESC'
    );

    res.json({ success: true, products: result.rows });

  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Update Product
router.put('/:id', verifyAdmin, async (req, res) => {
  try {
    const { name, purchase_price, selling_price, stock, unit } = req.body;

    const result = await pool.query(
      `UPDATE products
       SET name=$1, purchase_price=$2, selling_price=$3,
           stock=$4, unit=$5
       WHERE id=$6 RETURNING *`,
      [name, purchase_price, selling_price, stock, unit, req.params.id]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    res.json({ success: true, product: result.rows[0] });

  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Delete Product
router.delete('/:id', verifyAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      'DELETE FROM products WHERE id=$1 RETURNING id',
      [req.params.id]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    res.json({ success: true, message: 'Product deleted successfully' });

  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
