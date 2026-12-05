
const express = require('express');
const pool = require('../config/db');
const verifyAdmin = require('../middleware/auth');

const router = express.Router();

// Add Expense
router.post('/', verifyAdmin, async (req, res) => {
  try {
    const {
      title,
      category,
      expense_type,
      amount,
      expense_date,
      notes
    } = req.body;

    if (!title || amount == null || Number(amount) <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Title and valid amount are required'
      });
    }

    if (!Number.isFinite(Number(amount))) {
      return res.status(400).json({
        success: false,
        message: 'Invalid expense amount'
      });
    }

    if (!['regular', 'other'].includes(expense_type || 'regular')) {
      return res.status(400).json({
        success: false,
        message: 'Invalid expense type'
      });
    }

    const result = await pool.query(
      `INSERT INTO expenses
       (title, category, expense_type, amount, expense_date, notes)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        title,
        category || 'General',
        expense_type || 'regular',
        amount,
        expense_date || new Date().toISOString().slice(0, 10),
        notes || null
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Expense added successfully',
      expense: result.rows[0]
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Get All Expenses (with filters)
router.get('/', verifyAdmin, async (req, res) => {
  try {
    const { from, to, type } = req.query;

    const result = await pool.query(
      `SELECT * FROM expenses
       WHERE ($1::date IS NULL OR expense_date >= $1)
       AND ($2::date IS NULL OR expense_date <= $2)
       AND ($3::text IS NULL OR expense_type = $3)
       ORDER BY expense_date DESC, id DESC`,
      [from || null, to || null, type || null]
    );

    res.json({
      success: true,
      expenses: result.rows
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Update Expense
router.put('/:id', verifyAdmin, async (req, res) => {
  try {
    const {
      title, category, expense_type, amount, expense_date, notes
    } = req.body;

    if (!title || !Number.isFinite(Number(amount)) || Number(amount) <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Valid title and amount required'
      });
    }

    if (!['regular', 'other'].includes(expense_type)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid expense type'
      });
    }

    const result = await pool.query(
      `UPDATE expenses
       SET title=$1, category=$2, expense_type=$3,
           amount=$4, expense_date=$5, notes=$6
       WHERE id=$7 RETURNING *`,
      [
        title, category, expense_type, amount,
        expense_date, notes, req.params.id
      ]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: 'Expense not found'
      });
    }

    res.json({
      success: true,
      expense: result.rows[0]
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Delete Expense
router.delete('/:id', verifyAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      'DELETE FROM expenses WHERE id=$1 RETURNING id',
      [req.params.id]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: 'Expense not found'
      });
    }

    res.json({
      success: true,
      message: 'Expense deleted successfully'
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

module.exports = router;
