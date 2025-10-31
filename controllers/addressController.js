const db = require('../config/db');

// Helper function to create address table if it doesn't exist
const createAddressTable = async () => {
  try {
    const createTableQuery = `
      CREATE TABLE IF NOT EXISTS addresses (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        name VARCHAR(100) NOT NULL,
        phone VARCHAR(20) NOT NULL,
        address_line1 VARCHAR(255) NOT NULL,
        address_line2 VARCHAR(255),
        city VARCHAR(100) NOT NULL,
        state VARCHAR(100) NOT NULL,
        postal_code VARCHAR(20) NOT NULL,
        country VARCHAR(100) NOT NULL,
        is_default BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `;
    await db.query(createTableQuery);
    console.log('Address table is ready');
  } catch (err) {
    console.error('Error creating address table:', err);
  }
};

// Table creation is now handled in db.js

// Get all addresses for a user
exports.getUserAddresses = async (req, res) => {
  try {
    const userId = req.user.id;

    const query = `
      SELECT id, name, phone, address_line1, address_line2, city, state, 
             postal_code, country, is_default, created_at, updated_at
      FROM addresses 
      WHERE user_id = $1
      ORDER BY is_default DESC, created_at DESC
    `;

    const result = await db.query(query, [userId]);
    res.json(result.rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

// Get address by ID
exports.getAddressById = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const query = `
      SELECT id, name, phone, address_line1, address_line2, city, state, 
             postal_code, country, is_default, created_at, updated_at
      FROM addresses 
      WHERE id = $1 AND user_id = $2
    `;

    const result = await db.query(query, [id, userId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ msg: 'Address not found' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

// Add a new address
exports.addAddress = async (req, res) => {
  try {
    const { name, phone, addressLine1, addressLine2, city, state, postalCode, country, isDefault } = req.body;
    const userId = req.user.id;

    // If this address is set as default, update all other addresses to not be default
    if (isDefault) {
      const updateDefaultQuery = `
        UPDATE addresses 
        SET is_default = FALSE 
        WHERE user_id = $1
      `;
      await db.query(updateDefaultQuery, [userId]);
    }

    const insertQuery = `
      INSERT INTO addresses (user_id, name, phone, address_line1, address_line2, 
                           city, state, postal_code, country, is_default)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING id, name, phone, address_line1, address_line2, city, state, 
                postal_code, country, is_default, created_at, updated_at
    `;

    const result = await db.query(insertQuery, [
      userId, name, phone, addressLine1, addressLine2, 
      city, state, postalCode, country, isDefault || false
    ]);

    res.status(201).json({
      msg: 'Address added successfully',
      address: result.rows[0]
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

// Update an address
exports.updateAddress = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, phone, addressLine1, addressLine2, city, state, postalCode, country, isDefault } = req.body;
    const userId = req.user.id;

    // Check if address belongs to user
    const checkQuery = 'SELECT id FROM addresses WHERE id = $1 AND user_id = $2';
    const checkResult = await db.query(checkQuery, [id, userId]);

    if (checkResult.rows.length === 0) {
      return res.status(404).json({ msg: 'Address not found' });
    }

    // If this address is set as default, update all other addresses to not be default
    if (isDefault) {
      const updateDefaultQuery = `
        UPDATE addresses 
        SET is_default = FALSE 
        WHERE user_id = $1 AND id != $2
      `;
      await db.query(updateDefaultQuery, [userId, id]);
    }

    const updateQuery = `
      UPDATE addresses 
      SET name = $1, phone = $2, address_line1 = $3, address_line2 = $4, 
          city = $5, state = $6, postal_code = $7, country = $8, 
          is_default = $9, updated_at = CURRENT_TIMESTAMP
      WHERE id = $10 AND user_id = $11
      RETURNING id, name, phone, address_line1, address_line2, city, state, 
                postal_code, country, is_default, created_at, updated_at
    `;

    const result = await db.query(updateQuery, [
      name, phone, addressLine1, addressLine2, city, state, 
      postalCode, country, isDefault || false, id, userId
    ]);

    res.json({
      msg: 'Address updated successfully',
      address: result.rows[0]
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

// Delete an address
exports.deleteAddress = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    // Check if address belongs to user
    const checkQuery = 'SELECT id FROM addresses WHERE id = $1 AND user_id = $2';
    const checkResult = await db.query(checkQuery, [id, userId]);

    if (checkResult.rows.length === 0) {
      return res.status(404).json({ msg: 'Address not found' });
    }

    await db.query('DELETE FROM addresses WHERE id = $1', [id]);

    res.json({ msg: 'Address deleted successfully' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

// Set address as default
exports.setDefaultAddress = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    // Check if address belongs to user
    const checkQuery = 'SELECT id FROM addresses WHERE id = $1 AND user_id = $2';
    const checkResult = await db.query(checkQuery, [id, userId]);

    if (checkResult.rows.length === 0) {
      return res.status(404).json({ msg: 'Address not found' });
    }

    // Update all addresses to not be default
    const updateAllQuery = `
      UPDATE addresses 
      SET is_default = FALSE 
      WHERE user_id = $1
    `;
    await db.query(updateAllQuery, [userId]);

    // Set the specified address as default
    const updateDefaultQuery = `
      UPDATE addresses 
      SET is_default = TRUE, updated_at = CURRENT_TIMESTAMP
      WHERE id = $1 AND user_id = $2
      RETURNING id, name, is_default
    `;

    const result = await db.query(updateDefaultQuery, [id, userId]);

    res.json({
      msg: 'Default address updated successfully',
      address: result.rows[0]
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};
