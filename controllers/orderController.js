const db = require('../config/db');

// Helper function to create order tables if they don't exist
const createOrderTables = async () => {
  try {
    // Create orders table
    const createOrdersTable = `
      CREATE TABLE IF NOT EXISTS orders (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        address_id INTEGER REFERENCES addresses(id) ON DELETE SET NULL,
        total_amount DECIMAL(10, 2) NOT NULL,
        status VARCHAR(50) DEFAULT 'pending',
        payment_method VARCHAR(50) NOT NULL,
        payment_status VARCHAR(50) DEFAULT 'pending',
        delivery_notes TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `;
    await db.query(createOrdersTable);

    // Create order items table
    const createOrderItemsTable = `
      CREATE TABLE IF NOT EXISTS order_items (
        id SERIAL PRIMARY KEY,
        order_id INTEGER REFERENCES orders(id) ON DELETE CASCADE,
        product_id INTEGER REFERENCES products(id) ON DELETE CASCADE,
        quantity INTEGER NOT NULL,
        price DECIMAL(10, 2) NOT NULL
      )
    `;
    await db.query(createOrderItemsTable);

    console.log('Order tables are ready');
  } catch (err) {
    console.error('Error creating order tables:', err);
  }
};

// Table creation is now handled in db.js

// Create a new order
exports.createOrder = async (req, res) => {
  try {
    const { addressId, items, paymentMethod, deliveryNotes } = req.body;
    const userId = req.user.id;

    // Validate address belongs to user
    if (addressId) {
      const addressQuery = 'SELECT id FROM addresses WHERE id = $1 AND user_id = $2';
      const addressResult = await db.query(addressQuery, [addressId, userId]);

      if (addressResult.rows.length === 0) {
        return res.status(400).json({ msg: 'Invalid address' });
      }
    }

    // Calculate total amount and validate products
    let totalAmount = 0;
    const productIds = items.map(item => item.productId);

    // Check if all products exist and are in stock
    const productsQuery = 'SELECT id, name, price, in_stock FROM products WHERE id = ANY($1)';
    const productsResult = await db.query(productsQuery, [productIds]);

    if (productsResult.rows.length !== productIds.length) {
      return res.status(400).json({ msg: 'One or more products not found' });
    }

    // Check stock and calculate total
    const products = {};
    productsResult.rows.forEach(product => {
      products[product.id] = product;

      if (!product.in_stock) {
        return res.status(400).json({ msg: `Product ${product.name} is out of stock` });
      }
    });

    items.forEach(item => {
      const product = products[item.productId];
      totalAmount += product.price * item.quantity;
    });

    // Start transaction
    await db.query('BEGIN');

    try {
      // Create order
      const orderQuery = `
        INSERT INTO orders (user_id, address_id, total_amount, payment_method, delivery_notes)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id, total_amount, status, created_at
      `;

      const orderResult = await db.query(orderQuery, [
        userId, addressId, totalAmount, paymentMethod, deliveryNotes
      ]);

      const orderId = orderResult.rows[0].id;

      // Create order items
      const orderItemsQuery = `
        INSERT INTO order_items (order_id, product_id, quantity, price)
        VALUES ($1, $2, $3, $4)
      `;

      for (const item of items) {
        const product = products[item.productId];
        await db.query(orderItemsQuery, [
          orderId, item.productId, item.quantity, product.price
        ]);
      }

      // Commit transaction
      await db.query('COMMIT');

      res.status(201).json({
        msg: 'Order created successfully',
        order: orderResult.rows[0]
      });
    } catch (err) {
      // Rollback transaction on error
      await db.query('ROLLBACK');
      throw err;
    }
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

// Get all orders for a user
exports.getUserOrders = async (req, res) => {
  try {
    const userId = req.user.id;
    const { status, page = 1, limit = 10 } = req.query;

    let query = `
      SELECT o.id, o.total_amount, o.status, o.payment_method, o.payment_status,
             o.delivery_notes, o.created_at, o.updated_at,
             a.name as address_name, a.phone, a.address_line1, a.city, a.state,
             a.postal_code, a.country
      FROM orders o
      LEFT JOIN addresses a ON o.address_id = a.id
      WHERE o.user_id = $1
    `;

    const queryParams = [userId];
    let paramIndex = 2;

    // Add status filter
    if (status) {
      query += ` AND o.status = $${paramIndex}`;
      queryParams.push(status);
      paramIndex++;
    }

    // Add sorting and pagination
    query += ' ORDER BY o.created_at DESC';

    const offset = (page - 1) * limit;
    query += ` LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    queryParams.push(limit, offset);

    const result = await db.query(query, queryParams);

    // Get total count for pagination
    let countQuery = 'SELECT COUNT(*) FROM orders WHERE user_id = $1';
    let countParams = [userId];

    if (status) {
      countQuery += ' AND status = $2';
      countParams.push(status);
    }

    const countResult = await db.query(countQuery, countParams);
    const totalCount = parseInt(countResult.rows[0].count);

    // Get order items for each order
    const ordersWithItems = [];

    for (const order of result.rows) {
      const itemsQuery = `
        SELECT oi.id, oi.product_id, oi.quantity, oi.price,
               p.name as product_name, p.image_url
        FROM order_items oi
        JOIN products p ON oi.product_id = p.id
        WHERE oi.order_id = $1
      `;

      const itemsResult = await db.query(itemsQuery, [order.id]);

      ordersWithItems.push({
        ...order,
        items: itemsResult.rows
      });
    }

    res.json({
      orders: ordersWithItems,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: totalCount,
        pages: Math.ceil(totalCount / limit)
      }
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

// Get order by ID
exports.getOrderById = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    // Get order details
    const orderQuery = `
      SELECT o.id, o.total_amount, o.status, o.payment_method, o.payment_status,
             o.delivery_notes, o.created_at, o.updated_at,
             a.name as address_name, a.phone, a.address_line1, a.city, a.state,
             a.postal_code, a.country
      FROM orders o
      LEFT JOIN addresses a ON o.address_id = a.id
      WHERE o.id = $1 AND o.user_id = $2
    `;

    const orderResult = await db.query(orderQuery, [id, userId]);

    if (orderResult.rows.length === 0) {
      return res.status(404).json({ msg: 'Order not found' });
    }

    // Get order items
    const itemsQuery = `
      SELECT oi.id, oi.product_id, oi.quantity, oi.price,
             p.name as product_name, p.image_url
      FROM order_items oi
      JOIN products p ON oi.product_id = p.id
      WHERE oi.order_id = $1
    `;

    const itemsResult = await db.query(itemsQuery, [id]);

    const order = orderResult.rows[0];
    order.items = itemsResult.rows;

    res.json(order);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

// Cancel an order
exports.cancelOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    // Check if order exists and belongs to user
    const checkQuery = 'SELECT id, status FROM orders WHERE id = $1 AND user_id = $2';
    const checkResult = await db.query(checkQuery, [id, userId]);

    if (checkResult.rows.length === 0) {
      return res.status(404).json({ msg: 'Order not found' });
    }

    const orderStatus = checkResult.rows[0].status;

    // Check if order can be cancelled
    if (orderStatus !== 'pending' && orderStatus !== 'processing') {
      return res.status(400).json({ msg: 'Order cannot be cancelled at this stage' });
    }

    // Update order status
    const updateQuery = `
      UPDATE orders 
      SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP
      WHERE id = $1 AND user_id = $2
      RETURNING id, status
    `;

    const result = await db.query(updateQuery, [id, userId]);

    res.json({
      msg: 'Order cancelled successfully',
      order: result.rows[0]
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

// Update payment status
exports.updatePaymentStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { paymentStatus } = req.body;
    const userId = req.user.id;

    // Check if order exists and belongs to user
    const checkQuery = 'SELECT id FROM orders WHERE id = $1 AND user_id = $2';
    const checkResult = await db.query(checkQuery, [id, userId]);

    if (checkResult.rows.length === 0) {
      return res.status(404).json({ msg: 'Order not found' });
    }

    // Update payment status
    const updateQuery = `
      UPDATE orders 
      SET payment_status = $1, updated_at = CURRENT_TIMESTAMP
      WHERE id = $2 AND user_id = $3
      RETURNING id, payment_status
    `;

    const result = await db.query(updateQuery, [paymentStatus, id, userId]);

    res.json({
      msg: 'Payment status updated successfully',
      order: result.rows[0]
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};
