const db = require('../config/db');

// Helper function to create vendor-specific tables if they don't exist
const createVendorTables = async () => {
  try {
    // Update users table to include vendor fields
    const alterUsersTable = `
      ALTER TABLE users 
      ADD COLUMN IF NOT EXISTS isVendor BOOLEAN DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS businessName VARCHAR(255),
      ADD COLUMN IF NOT EXISTS businessDescription TEXT,
      ADD COLUMN IF NOT EXISTS businessAddress TEXT,
      ADD COLUMN IF NOT EXISTS approvedAt TIMESTAMP
    `;
    await db.query(alterUsersTable);

    // Create vendor products table
    const createProductsTable = `
      CREATE TABLE IF NOT EXISTS products (
        id SERIAL PRIMARY KEY,
        vendor_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        name VARCHAR(255) NOT NULL,
        description TEXT,
        price DECIMAL(10, 2) NOT NULL,
        category VARCHAR(100) NOT NULL,
        image_url VARCHAR(500),
        in_stock BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `;
    await db.query(createProductsTable);

    console.log('Vendor tables are ready');
  } catch (err) {
    console.error('Error creating vendor tables:', err);
  }
};

// Table creation is now handled in db.js

// Register as a vendor
exports.registerVendor = async (req, res) => {
  try {
    const { businessName, businessDescription, businessAddress } = req.body;
    const userId = req.user.id;

    // Update user to be a vendor
    const query = `
      UPDATE users 
      SET isVendor = TRUE, businessName = $1, businessDescription = $2, businessAddress = $3
      WHERE id = $4
      RETURNING id, name, email, isVendor, businessName
    `;

    const result = await db.query(query, [businessName, businessDescription, businessAddress, userId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ msg: 'User not found' });
    }

    res.json({
      msg: 'Vendor registration submitted successfully. Awaiting approval.',
      vendor: result.rows[0]
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

// Get vendor profile
exports.getVendorProfile = async (req, res) => {
  try {
    const userId = req.user.id;

    const query = `
      SELECT id, name, email, phone, isVerified, isVendor, businessName, 
             businessDescription, businessAddress, approvedAt, created_at
      FROM users 
      WHERE id = $1 AND isVendor = TRUE
    `;

    const result = await db.query(query, [userId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ msg: 'Vendor not found' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

// Update vendor profile
exports.updateVendorProfile = async (req, res) => {
  try {
    const { businessName, businessDescription, businessAddress } = req.body;
    const userId = req.user.id;

    const query = `
      UPDATE users 
      SET businessName = $1, businessDescription = $2, businessAddress = $3
      WHERE id = $4 AND isVendor = TRUE
      RETURNING id, name, email, businessName, businessDescription, businessAddress
    `;

    const result = await db.query(query, [businessName, businessDescription, businessAddress, userId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ msg: 'Vendor not found' });
    }

    res.json({
      msg: 'Vendor profile updated successfully',
      vendor: result.rows[0]
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

// Get vendor's products
exports.getVendorProducts = async (req, res) => {
  try {
    const userId = req.user.id;

    const query = `
      SELECT id, name, description, price, category, image_url, in_stock, created_at, updated_at
      FROM products 
      WHERE vendor_id = $1
      ORDER BY created_at DESC
    `;

    const result = await db.query(query, [userId]);
    res.json(result.rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

// Add a new product
exports.addProduct = async (req, res) => {
  try {
    const { name, description, price, category, imageUrl, inStock } = req.body;
    const vendorId = req.user.id;

    const query = `
      INSERT INTO products (vendor_id, name, description, price, category, image_url, in_stock)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING id, name, price, category
    `;

    const result = await db.query(query, [
      vendorId, name, description, price, category, imageUrl, inStock !== undefined ? inStock : true
    ]);

    res.status(201).json({
      msg: 'Product added successfully',
      product: result.rows[0]
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

// Update a product
exports.updateProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, price, category, imageUrl, inStock } = req.body;
    const vendorId = req.user.id;

    // Check if product belongs to this vendor
    const checkQuery = 'SELECT vendor_id FROM products WHERE id = $1';
    const checkResult = await db.query(checkQuery, [id]);

    if (checkResult.rows.length === 0) {
      return res.status(404).json({ msg: 'Product not found' });
    }

    if (parseInt(checkResult.rows[0].vendor_id) !== vendorId) {
      return res.status(403).json({ msg: 'Not authorized to update this product' });
    }

    const query = `
      UPDATE products 
      SET name = $1, description = $2, price = $3, category = $4, 
          image_url = $5, in_stock = $6, updated_at = CURRENT_TIMESTAMP
      WHERE id = $7 AND vendor_id = $8
      RETURNING id, name, price, category, in_stock
    `;

    const result = await db.query(query, [
      name, description, price, category, imageUrl, inStock !== undefined ? inStock : true, id, vendorId
    ]);

    res.json({
      msg: 'Product updated successfully',
      product: result.rows[0]
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

// Delete a product
exports.deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const vendorId = req.user.id;

    // Check if product belongs to this vendor
    const checkQuery = 'SELECT vendor_id FROM products WHERE id = $1';
    const checkResult = await db.query(checkQuery, [id]);

    if (checkResult.rows.length === 0) {
      return res.status(404).json({ msg: 'Product not found' });
    }

    if (parseInt(checkResult.rows[0].vendor_id) !== vendorId) {
      return res.status(403).json({ msg: 'Not authorized to delete this product' });
    }

    const query = 'DELETE FROM products WHERE id = $1 AND vendor_id = $2';
    await db.query(query, [id, vendorId]);

    res.json({ msg: 'Product deleted successfully' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

// Get vendor's orders
exports.getVendorOrders = async (req, res) => {
  try {
    const vendorId = req.user.id;

    const query = `
      SELECT o.id, o.user_id, o.total_amount, o.status, o.created_at,
             u.name as user_name, u.email as user_email,
             oi.product_id, oi.quantity, oi.price,
             p.name as product_name
      FROM orders o
      JOIN order_items oi ON o.id = oi.order_id
      JOIN users u ON o.user_id = u.id
      JOIN products p ON oi.product_id = p.id
      WHERE p.vendor_id = $1
      ORDER BY o.created_at DESC
    `;

    const result = await db.query(query, [vendorId]);

    // Group by order
    const orders = {};
    result.rows.forEach(row => {
      if (!orders[row.id]) {
        orders[row.id] = {
          id: row.id,
          user_id: row.user_id,
          user_name: row.user_name,
          user_email: row.user_email,
          total_amount: row.total_amount,
          status: row.status,
          created_at: row.created_at,
          items: []
        };
      }

      orders[row.id].items.push({
        product_id: row.product_id,
        product_name: row.product_name,
        quantity: row.quantity,
        price: row.price
      });
    });

    res.json(Object.values(orders));
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};
