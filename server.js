
// const express = require('express');
// const cors = require('cors');
// const pool = require('./config/db');
// const verifyAdmin = require('./middleware/auth');
// const productRoutes = require('./routes/products');
// const salesRoutes = require('./routes/sales');
// const expenseRoutes = require('./routes/expenses');
// const dashboardRoutes = require('./routes/dashboard');
// require('dotenv').config();

// const app = express();

// app.use(cors());
// app.use(express.json());
// app.use(express.urlencoded({ extended: true }));
// app.use(cors({
//   origin: process.env.FRONTEND_URL
// }));
// const authRoutes = require('./routes/auth');
// app.use('/api/auth', authRoutes);
// app.use('/api/products', productRoutes);
// app.use('/api/sales', salesRoutes);
// app.use('/api/expenses', expenseRoutes);
// app.use('/api/dashboard', dashboardRoutes);
// app.get('/api/auth/profile', verifyAdmin, (req, res) => {
//   res.json({
//     success: true,
//     admin: req.admin
//   });
// });
// app.get('/api/db-check', async (req, res) => {
//   try {
//     const result = await pool.query('SELECT NOW()');

//     res.json({
//       success: true,
//       message: 'Database connected successfully!',
//       time: result.rows[0].now
//     });
//   } catch (error) {
//     console.error(error.message);
//     res.status(500).json({
//       success: false,
//       message: 'Database connection failed'
//     });
//   }
// });
// app.get('/', (req, res) => {
//   res.json({
//     success: true,
//     message: 'My Fast Food API is running!'
//   });
// });

// const PORT = process.env.PORT || 5000;

// app.listen(PORT, () => {
//   console.log(`Server running on port ${PORT}`);
// });

const express = require('express');
const cors = require('cors');
const pool = require('./config/db');
const path = require('path');

require('dotenv').config();

const app = express();

app.use(cors({
  origin: process.env.FRONTEND_URL || '*'
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'admin-dashboard', 'dist')));

const authRoutes = require('./routes/auth');
const productRoutes = require('./routes/products');
const salesRoutes = require('./routes/sales');
const expenseRoutes = require('./routes/expenses');
const dashboardRoutes = require('./routes/dashboard');
app.get('/api/db-check', async (req, res) => {
  try {
    await pool.query('SELECT NOW()');

    res.json({
      success: true,
      message: 'Database connected successfully!'
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      success: false,
      message: 'Database connection failed'
    });
  }
});
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'My Fast Food API is running!'
  });
});

app.get('/health', (req, res) => {
  res.json({ success: true, status: 'healthy' });
});

app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/sales', salesRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/dashboard', dashboardRoutes);

const PORT = process.env.PORT || 5000;

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
});
