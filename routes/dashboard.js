
const express = require('express');
const pool = require('../config/db');
const verifyAdmin = require('../middleware/auth');

const router = express.Router();

// Dashboard Summary
router.get('/summary', verifyAdmin, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        COALESCE((
          SELECT SUM(total_amount)
          FROM sales
          WHERE sale_date >= CURRENT_DATE
            AND sale_date < CURRENT_DATE + INTERVAL '1 day'
        ), 0) AS total_sales,

        COALESCE((
          SELECT SUM(amount)
          FROM expenses
          WHERE expense_date = CURRENT_DATE
            AND expense_type = 'regular'
        ), 0) AS regular_expenses,

        COALESCE((
          SELECT SUM(amount)
          FROM expenses
          WHERE expense_date = CURRENT_DATE
            AND expense_type = 'other'
        ), 0) AS other_expenses,

        COALESCE((
  SELECT SUM(si.quantity * si.purchase_price)
  FROM sale_items si
  JOIN sales s ON s.id = si.sale_id
  WHERE s.sale_date >= CURRENT_DATE
    AND s.sale_date < CURRENT_DATE + INTERVAL '1 day'
), 0) AS product_cost
    `);

    const data = result.rows[0];

    const sales = Number(data.total_sales);
    const regular = Number(data.regular_expenses);
    const other = Number(data.other_expenses);
    const cost = Number(data.product_cost);

    res.json({
      success: true,
      summary: {
        total_sales: sales,
    product_cost: cost,
    regular_expenses: regular,
    other_expenses: other,
    total_expenses: cost + regular + other,
    net_profit: sales - cost - regular - other
      }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Daily / Weekly / Monthly / Yearly Reports
router.get('/reports', verifyAdmin, async (req, res) => {
  try {
    const { period = 'daily' } = req.query;

    const formats = {
      daily: 'YYYY-MM-DD',
      weekly: 'IYYY-"W"IW',
      monthly: 'YYYY-MM',
      yearly: 'YYYY'
    };

    if (!formats[period]) {
      return res.status(400).json({
        success: false,
        message: 'Invalid report period'
      });
    }

    const result = await pool.query(`
WITH sales_data AS (
  SELECT
    TO_CHAR(sale_date, $1) AS period,
    SUM(total_amount) AS sales
  FROM sales
  GROUP BY 1
),
cost_data AS (
  SELECT
    TO_CHAR(s.sale_date, $1) AS period,
    SUM(si.quantity * si.purchase_price) AS product_cost
  FROM sales s
  JOIN sale_items si ON si.sale_id = s.id
  GROUP BY 1
),
expense_data AS (
  SELECT
    TO_CHAR(expense_date, $1) AS period,
    SUM(CASE WHEN expense_type = 'regular'
        THEN amount ELSE 0 END) AS regular_expenses,
    SUM(CASE WHEN expense_type = 'other'
        THEN amount ELSE 0 END) AS other_expenses
  FROM expenses
  GROUP BY 1
),
periods AS (
  SELECT period FROM sales_data
  UNION
  SELECT period FROM cost_data
  UNION
  SELECT period FROM expense_data
)
SELECT
  p.period,
  COALESCE(s.sales, 0) AS sales,
  COALESCE(c.product_cost, 0) AS product_cost,
  COALESCE(e.regular_expenses, 0) AS regular_expenses,
  COALESCE(e.other_expenses, 0) AS other_expenses,
  COALESCE(c.product_cost, 0)
    + COALESCE(e.regular_expenses, 0)
    + COALESCE(e.other_expenses, 0) AS total_expenses,
  COALESCE(s.sales, 0)
    - COALESCE(c.product_cost, 0)
    - COALESCE(e.regular_expenses, 0)
    - COALESCE(e.other_expenses, 0) AS net_profit
FROM periods p
LEFT JOIN sales_data s ON s.period = p.period
LEFT JOIN cost_data c ON c.period = p.period
LEFT JOIN expense_data e ON e.period = p.period
ORDER BY p.period DESC
    `, [formats[period]]);

    res.json({
      success: true,
      period,
      reports: result.rows
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

module.exports = router;
