const db = require('../config/db');

// Helper function to create admin-specific tables if they don't exist
const createAdminTables = async () => {
  try {
    // Create admin roles table
    const createRolesTable = `
      CREATE TABLE IF NOT EXISTS admin_roles (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        role VARCHAR(50) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `;
    await db.query(createRolesTable);
    console.log('Admin roles table is ready');
  } catch (err) {
    console.error('Error creating admin tables:', err);
  }
};

// Table creation is now handled in db.js

// Get all users
exports.getAllUsers = async (req, res) => {
  try {
    const query = `
      SELECT id, name, email, phone, isVerified, created_at 
      FROM users 
      ORDER BY created_at DESC
    `;
    const result = await db.query(query);
    res.json(result.rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

// Get user by ID
exports.getUserById = async (req, res) => {
  try {
    const { id } = req.params;
    const query = `
      SELECT id, name, email, phone, isVerified, created_at 
      FROM users 
      WHERE id = $1
    `;
    const result = await db.query(query, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ msg: 'User not found' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

// Update user status (activate/deactivate)
exports.updateUserStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { isVerified } = req.body;

    const query = `
      UPDATE users 
      SET isVerified = $1 
      WHERE id = $2 
      RETURNING id, name, email, isVerified
    `;

    const result = await db.query(query, [isVerified, id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ msg: 'User not found' });
    }

    res.json({
      msg: `User ${isVerified ? 'activated' : 'deactivated'} successfully`,
      user: result.rows[0]
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

// Get all vendors
exports.getAllVendors = async (req, res) => {
  try {
    const query = `
      SELECT id, name, email, phone, isVerified, created_at 
      FROM users 
      WHERE isVendor = TRUE
      ORDER BY created_at DESC
    `;
    const result = await db.query(query);
    res.json(result.rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

// Approve vendor
exports.approveVendor = async (req, res) => {
  try {
    const { id } = req.params;

    const query = `
      UPDATE users 
      SET isVerified = TRUE, isVendor = TRUE 
      WHERE id = $1 
      RETURNING id, name, email, isVerified, isVendor
    `;

    const result = await db.query(query, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ msg: 'Vendor not found' });
    }

    res.json({
      msg: 'Vendor approved successfully',
      vendor: result.rows[0]
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

// Get all orders
exports.getAllOrders = async (req, res) => {
  try {
    const query = `
      SELECT o.id, o.user_id, o.total_amount, o.status, o.created_at,
             u.name as user_name, u.email as user_email
      FROM orders o
      JOIN users u ON o.user_id = u.id
      ORDER BY o.created_at DESC
    `;
    const result = await db.query(query);
    res.json(result.rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

// Update order status
exports.updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const validStatuses = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ msg: 'Invalid status' });
    }

    const query = `
      UPDATE orders 
      SET status = $1 
      WHERE id = $2 
      RETURNING id, status
    `;

    const result = await db.query(query, [status, id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ msg: 'Order not found' });
    }

    res.json({
      msg: 'Order status updated successfully',
      order: result.rows[0]
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

// Get system statistics
exports.getSystemStats = async (req, res) => {
  try {
    // Get user count
    const userCountQuery = 'SELECT COUNT(*) FROM users';
    const userCountResult = await db.query(userCountQuery);
    const userCount = parseInt(userCountResult.rows[0].count);

    // Get vendor count
    const vendorCountQuery = 'SELECT COUNT(*) FROM users WHERE isVendor = TRUE';
    const vendorCountResult = await db.query(vendorCountQuery);
    const vendorCount = parseInt(vendorCountResult.rows[0].count);

    // Get product count
    const productCountQuery = 'SELECT COUNT(*) FROM products';
    const productCountResult = await db.query(productCountQuery);
    const productCount = parseInt(productCountResult.rows[0].count);

    // Get order count
    const orderCountQuery = 'SELECT COUNT(*) FROM orders';
    const orderCountResult = await db.query(orderCountQuery);
    const orderCount = parseInt(orderCountResult.rows[0].count);

    // Get total revenue
    const revenueQuery = "SELECT SUM(total_amount) FROM orders WHERE status = 'delivered'";
    const revenueResult = await db.query(revenueQuery);
    const totalRevenue = parseFloat(revenueResult.rows[0].sum) || 0;

    res.json({
      users: userCount,
      vendors: vendorCount,
      products: productCount,
      orders: orderCount,
      revenue: totalRevenue
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};
