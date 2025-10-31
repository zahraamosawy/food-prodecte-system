const db = require('../config/db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// Helper function to generate a 6-digit OTP
const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

// Register a new user
exports.register = async (req, res) => {
  try {
    const { name, phone } = req.body;

    // Check if user already exists
    const userQuery = 'SELECT * FROM "user" WHERE phone = $1';
    const userResult = await db.query(userQuery, [phone]);

    if (userResult.rows.length > 0) {
      return res.status(400).json({ msg: 'User already exists' });
    }

    // Generate OTP
    const otpCode = generateOTP();
    const otpCreatedAt = new Date(); // Current timestamp

    // Create new user
    const insertQuery = `
      INSERT INTO "user" (name, phone, otp, otpCreatedAt)
      VALUES ($1, $2, $3, $4) RETURNING id
    `;

    const newUser = await db.query(insertQuery, [name, phone, otpCode, otpCreatedAt]);

    // Generate JWT token
    const payload = {
      user: {
        id: newUser.rows[0].id
      }
    };

    jwt.sign(
      payload,
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRE },
      (err, token) => {
        if (err) throw err;
        res.json({
          token,
          msg: 'User registered successfully. OTP sent for verification.',
          // In a real app, you would send the OTP via SMS or email
          // For development, we'll include it in the response
          otp: otpCode
        });
      }
    );
  } catch (err) {
    console.error('Error details:', err);
    console.error('Error message:', err.message);
    console.error('Error stack:', err.stack);
    res.status(500).json({ 
      msg: 'Server error',
      error: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error'
    });
  }
};

// Login user
exports.login = async (req, res) => {
  try {
    const { phone } = req.body;

    // Check for user
    const userQuery = 'SELECT * FROM "user" WHERE phone = $1';
    const userResult = await db.query(userQuery, [phone]);

    if (userResult.rows.length === 0) {
      return res.status(400).json({ msg: 'User not found' });
    }

    const user = userResult.rows[0];

    // Generate OTP for login verification
    const otpCode = generateOTP();
    const otpCreatedAt = new Date(); // Current timestamp

    // Update user with new OTP
    const updateQuery = `
      UPDATE "user" 
      SET otp = $1, otpCreatedAt = $2 
      WHERE id = $3
    `;

    await db.query(updateQuery, [otpCode, otpCreatedAt, user.id]);

    // Generate JWT token
    const payload = {
      user: {
        id: user.id
      }
    };

    jwt.sign(
      payload,
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRE },
      (err, token) => {
        if (err) throw err;
        res.json({
          token,
          msg: 'Login successful. OTP sent for verification.',
          // In a real app, you would send the OTP via SMS or email
          // For development, we'll include it in the response
          otp: otpCode
        });
      }
    );
  } catch (err) {
    console.error('Error details:', err);
    console.error('Error message:', err.message);
    console.error('Error stack:', err.stack);
    res.status(500).json({ 
      msg: 'Server error',
      error: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error'
    });
  }
};

// Verify OTP
exports.verifyOTP = async (req, res) => {
  try {
    const { otp, phone } = req.body;

    // If no user ID from token, try to find user by phone
    let userId;
    if (req.user && req.user.id) {
      userId = req.user.id;
    } else if (phone) {
      const phoneQuery = 'SELECT id FROM "user" WHERE phone = $1';
      const phoneResult = await db.query(phoneQuery, [phone]);
      if (phoneResult.rows.length === 0) {
        return res.status(404).json({ msg: 'User not found with this phone number' });
      }
      userId = phoneResult.rows[0].id;
    } else {
      return res.status(400).json({ msg: 'Either provide a token or phone number' });
    }

    // Get user from database
    const userQuery = 'SELECT * FROM "user" WHERE id = $1';
    const userResult = await db.query(userQuery, [userId]);

    if (userResult.rows.length === 0) {
      return res.status(404).json({ msg: 'User not found' });
    }

    const user = userResult.rows[0];

    // Check if OTP exists
    if (!user.otp) {
      return res.status(400).json({ msg: 'No OTP was generated for this user' });
    }

    // Check if OTP has expired (assuming OTP expires after 10 minutes)
    const otpTime = new Date(user.otpCreatedAt);
    const currentTime = new Date();
    const diffMinutes = Math.floor((currentTime - otpTime) / (1000 * 60));

    if (diffMinutes > 10) {
      return res.status(400).json({ msg: 'OTP has expired' });
    }

    // Check if OTP matches
    if (user.otp !== otp) {
      return res.status(400).json({ msg: 'Invalid OTP' });
    }

    // Clear OTP after successful verification
    const updateQuery = `
      UPDATE "user" 
      SET otp = NULL, otpCreatedAt = NULL 
      WHERE id = $1
    `;

    await db.query(updateQuery, [userId]);

    // Generate JWT token after successful OTP verification
    const payload = {
      user: {
        id: userId
      }
    };

    jwt.sign(
      payload,
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRE },
      (err, token) => {
        if (err) throw err;
        res.json({
          token,
          msg: 'OTP verified successfully.'
        });
      }
    );
  } catch (err) {
    console.error('Error details:', err);
    console.error('Error message:', err.message);
    console.error('Error stack:', err.stack);
    res.status(500).json({ 
      msg: 'Server error',
      error: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error'
    });
  }
};

// Resend OTP
exports.resendOTP = async (req, res) => {
  try {
    const userId = req.user.id;

    // Get user from database
    const userQuery = 'SELECT * FROM "user" WHERE id = $1';
    const userResult = await db.query(userQuery, [userId]);

    if (userResult.rows.length === 0) {
      return res.status(404).json({ msg: 'User not found' });
    }

    // Generate new OTP
    const otpCode = generateOTP();
    const otpCreatedAt = new Date(); // Current timestamp

    // Update user with new OTP
    const updateQuery = `
      UPDATE "user" 
      SET otp = $1, otpCreatedAt = $2 
      WHERE id = $3
    `;

    await db.query(updateQuery, [otpCode, otpCreatedAt, userId]);

    res.json({
      msg: 'New OTP generated successfully.',
      // In a real app, you would send the OTP via SMS or email
      // For development, we'll include it in the response
      otp: otpCode
    });
  } catch (err) {
    console.error('Error details:', err);
    console.error('Error message:', err.message);
    console.error('Error stack:', err.stack);
    res.status(500).json({ 
      msg: 'Server error',
      error: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error'
    });
  }
};

// Get user profile
exports.getUserProfile = async (req, res) => {
  try {
    const userId = req.user.id;

    // Get user from database (excluding OTP)
    const userQuery = `
      SELECT id, name, phone 
      FROM "user" 
      WHERE id = $1
    `;

    const userResult = await db.query(userQuery, [userId]);

    if (userResult.rows.length === 0) {
      return res.status(404).json({ msg: 'User not found' });
    }

    res.json(userResult.rows[0]);
  } catch (err) {
    console.error('Error details:', err);
    console.error('Error message:', err.message);
    console.error('Error stack:', err.stack);
    res.status(500).json({ 
      msg: 'Server error',
      error: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error'
    });
  }
};
