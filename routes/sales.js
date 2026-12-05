
const express = require('express');
const pool = require('../config/db');
const verifyAdmin = require('../middleware/auth');

const router = express.Router();

// Add Sale
router.post('/', verifyAdmin, async (req, res) => {
  const client = await pool.connect();

  try {
    const { items, payment_method, notes } = req.body;

    if (!Array.isArray(items) || !items.length) {
      return res.status(400).json({
        success: false,
        message: 'At least one product is required'
      });
    }

    if (!['cash', 'upi', 'card', 'credit'].includes(payment_method || 'cash')) {
      return res.status(400).json({
        success: false,
        message: 'Invalid payment method'
      });
    }

    await client.query('BEGIN');

    let total = 0;
    const saleItems = [];

    for (const item of items) {
      const quantity = Number(item.quantity);

      if (!Number.isFinite(quantity) || quantity <= 0) {
        throw new Error('Invalid product quantity');
      }

      const result = await client.query(
        'SELECT * FROM products WHERE id=$1 FOR UPDATE',
        [item.product_id]
      );

      if (!result.rows.length) {
        throw new Error(`Product ${item.product_id} not found`);
      }

      const product = result.rows[0];

      if (Number(product.stock) < quantity) {
        throw new Error(`Insufficient stock for ${product.name}`);
      }

      const price = Number(product.selling_price);
      total += price * quantity;

      saleItems.push({
        id: product.id,
        name: product.name,
        quantity,
        price,
        purchasePrice: Number(product.purchase_price)
      });

      await client.query(
        'UPDATE products SET stock = stock - $1 WHERE id = $2',
        [quantity, product.id]
      );
    }

    const sale = await client.query(
      `INSERT INTO sales (total_amount, payment_method, notes)
       VALUES ($1, $2, $3) RETURNING *`,
      [total, payment_method || 'cash', notes || null]
    );

    for (const item of saleItems) {
      await client.query(
        `INSERT INTO sale_items
         (sale_id, product_id, product_name, quantity,
          selling_price, purchase_price)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          sale.rows[0].id,
          item.id,
          item.name,
          item.quantity,
          item.price,
          item.purchasePrice
        ]
      );
    }

    await client.query('COMMIT');

    res.status(201).json({
      success: true,
      message: 'Sale recorded successfully',
      sale: sale.rows[0],
      items: saleItems
    });

  } catch (error) {
    await client.query('ROLLBACK');

    res.status(400).json({
      success: false,
      message: error.message
    });

  } finally {
    client.release();
  }
});

// Get All Sales
router.get('/', verifyAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM sales ORDER BY sale_date DESC'
    );

    res.json({
      success: true,
      sales: result.rows
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Get Sale Details
router.get('/:id', verifyAdmin, async (req, res) => {
  try {
    const sale = await pool.query(
      'SELECT * FROM sales WHERE id=$1',
      [req.params.id]
    );

    if (!sale.rows.length) {
      return res.status(404).json({
        success: false,
        message: 'Sale not found'
      });
    }

    const items = await pool.query(
      'SELECT * FROM sale_items WHERE sale_id=$1',
      [req.params.id]
    );

    res.json({
      success: true,
      sale: sale.rows[0],
      items: items.rows
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

module.exports = router;
