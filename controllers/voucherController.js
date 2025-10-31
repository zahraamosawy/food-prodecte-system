const db = require('../config/db');

// Helper function to create voucher tables if they don't exist
const createVoucherTables = async () => {
  try {
    // Create vouchers table
    const createVouchersTable = `
      CREATE TABLE IF NOT EXISTS vouchers (
        id SERIAL PRIMARY KEY,
        code VARCHAR(50) UNIQUE NOT NULL,
        description TEXT,
        discount_type VARCHAR(20) NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
        discount_value DECIMAL(10, 2) NOT NULL,
        min_order_amount DECIMAL(10, 2),
        max_discount_amount DECIMAL(10, 2),
        usage_limit INTEGER,
        used_count INTEGER DEFAULT 0,
        start_date TIMESTAMP,
        end_date TIMESTAMP,
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `;
    await db.query(createVouchersTable);

    // Create user_vouchers table
    const createUserVouchersTable = `
      CREATE TABLE IF NOT EXISTS user_vouchers (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        voucher_id INTEGER REFERENCES vouchers(id) ON DELETE CASCADE,
        order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
        discount_amount DECIMAL(10, 2) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `;
    await db.query(createUserVouchersTable);

    console.log('Voucher tables are ready');
  } catch (err) {
    console.error('Error creating voucher tables:', err);
  }
};

// Table creation is now handled in db.js

// Get all active vouchers
exports.getAllVouchers = async (req, res) => {
  try {
    const query = `
      SELECT id, code, description, discount_type, discount_value, min_order_amount,
             max_discount_amount, start_date, end_date, is_active
      FROM vouchers
      WHERE is_active = TRUE AND 
            (start_date IS NULL OR start_date <= CURRENT_TIMESTAMP) AND
            (end_date IS NULL OR end_date >= CURRENT_TIMESTAMP)
      ORDER BY created_at DESC
    `;

    const result = await db.query(query);
    res.json(result.rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

// Get voucher by code
exports.getVoucherByCode = async (req, res) => {
  try {
    const { code } = req.params;

    const query = `
      SELECT id, code, description, discount_type, discount_value, min_order_amount,
             max_discount_amount, usage_limit, used_count, start_date, end_date, is_active
      FROM vouchers
      WHERE code = $1 AND is_active = TRUE AND 
            (start_date IS NULL OR start_date <= CURRENT_TIMESTAMP) AND
            (end_date IS NULL OR end_date >= CURRENT_TIMESTAMP)
    `;

    const result = await db.query(query, [code]);

    if (result.rows.length === 0) {
      return res.status(404).json({ msg: 'Voucher not found or expired' });
    }

    const voucher = result.rows[0];

    // Check if usage limit has been reached
    if (voucher.usage_limit && voucher.used_count >= voucher.usage_limit) {
      return res.status(400).json({ msg: 'Voucher usage limit has been reached' });
    }

    res.json(voucher);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

// Apply voucher to order
exports.applyVoucher = async (req, res) => {
  try {
    const { code, orderAmount } = req.body;
    const userId = req.user.id;

    // Get voucher details
    const voucherQuery = `
      SELECT id, code, description, discount_type, discount_value, min_order_amount,
             max_discount_amount, usage_limit, used_count
      FROM vouchers
      WHERE code = $1 AND is_active = TRUE AND 
            (start_date IS NULL OR start_date <= CURRENT_TIMESTAMP) AND
            (end_date IS NULL OR end_date >= CURRENT_TIMESTAMP)
    `;

    const voucherResult = await db.query(voucherQuery, [code]);

    if (voucherResult.rows.length === 0) {
      return res.status(404).json({ msg: 'Voucher not found or expired' });
    }

    const voucher = voucherResult.rows[0];

    // Check if usage limit has been reached
    if (voucher.usage_limit && voucher.used_count >= voucher.usage_limit) {
      return res.status(400).json({ msg: 'Voucher usage limit has been reached' });
    }

    // Check if minimum order amount is met
    if (voucher.min_order_amount && orderAmount < voucher.min_order_amount) {
      return res.status(400).json({ 
        msg: `Minimum order amount of ${voucher.min_order_amount} is required to use this voucher` 
      });
    }

    // Calculate discount amount
    let discountAmount;
    if (voucher.discount_type === 'percentage') {
      discountAmount = (orderAmount * voucher.discount_value) / 100;

      // Apply max discount limit if applicable
      if (voucher.max_discount_amount && discountAmount > voucher.max_discount_amount) {
        discountAmount = voucher.max_discount_amount;
      }
    } else {
      discountAmount = voucher.discount_value;
    }

    // Check if user has already used this voucher
    const userVoucherQuery = `
      SELECT COUNT(*) as used_count
      FROM user_vouchers
      WHERE user_id = $1 AND voucher_id = $2
    `;

    const userVoucherResult = await db.query(userVoucherQuery, [userId, voucher.id]);
    const userUsedCount = parseInt(userVoucherResult.rows[0].used_count);

    // Check if voucher has a one-time use per user limit
    if (voucher.usage_limit && voucher.usage_limit <= userUsedCount) {
      return res.status(400).json({ msg: 'You have already used this voucher' });
    }

    res.json({
      voucher: {
        id: voucher.id,
        code: voucher.code,
        description: voucher.description,
        discount_type: voucher.discount_type,
        discount_value: voucher.discount_value
      },
      discountAmount,
      newTotal: orderAmount - discountAmount
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

// Use voucher (called after order is created)
exports.useVoucher = async (req, res) => {
  try {
    const { voucherId, orderId, discountAmount } = req.body;
    const userId = req.user.id;

    // Get voucher details
    const voucherQuery = `
      SELECT id, code, usage_limit, used_count
      FROM vouchers
      WHERE id = $1 AND is_active = TRUE
    `;

    const voucherResult = await db.query(voucherQuery, [voucherId]);

    if (voucherResult.rows.length === 0) {
      return res.status(404).json({ msg: 'Voucher not found or inactive' });
    }

    const voucher = voucherResult.rows[0];

    // Check if usage limit has been reached
    if (voucher.usage_limit && voucher.used_count >= voucher.usage_limit) {
      return res.status(400).json({ msg: 'Voucher usage limit has been reached' });
    }

    // Start transaction
    await db.query('BEGIN');

    try {
      // Create user voucher record
      const userVoucherQuery = `
        INSERT INTO user_vouchers (user_id, voucher_id, order_id, discount_amount)
        VALUES ($1, $2, $3, $4)
        RETURNING id
      `;

      await db.query(userVoucherQuery, [userId, voucherId, orderId, discountAmount]);

      // Update voucher used count
      const updateVoucherQuery = `
        UPDATE vouchers 
        SET used_count = used_count + 1, updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
      `;

      await db.query(updateVoucherQuery, [voucherId]);

      // Commit transaction
      await db.query('COMMIT');

      res.json({ msg: 'Voucher applied successfully' });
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

// Get user's voucher history
exports.getUserVoucherHistory = async (req, res) => {
  try {
    const userId = req.user.id;
    const { page = 1, limit = 10 } = req.query;

    const query = `
      SELECT uv.id, uv.discount_amount, uv.created_at,
             v.code, v.description, v.discount_type, v.discount_value,
             o.id as order_id, o.total_amount, o.status
      FROM user_vouchers uv
      JOIN vouchers v ON uv.voucher_id = v.id
      JOIN orders o ON uv.order_id = o.id
      WHERE uv.user_id = $1
      ORDER BY uv.created_at DESC
    `;

    const queryParams = [userId];

    // Add pagination
    const offset = (page - 1) * limit;
    const paginatedQuery = query + ` LIMIT $2 OFFSET $3`;
    queryParams.push(limit, offset);

    const result = await db.query(paginatedQuery, queryParams);

    // Get total count for pagination
    const countQuery = 'SELECT COUNT(*) FROM user_vouchers WHERE user_id = $1';
    const countResult = await db.query(countQuery, [userId]);
    const totalCount = parseInt(countResult.rows[0].count);

    res.json({
      vouchers: result.rows,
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
