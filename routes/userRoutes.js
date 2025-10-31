const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const auth = require('../middleware/auth');
const userController = require('../controllers/userController');

// Verify OTP
router.post(
  '/verify-otp',
  [
    body('otp', 'OTP is required').not().isEmpty()
  ],
  userController.verifyOTP
);

// Resend OTP
router.post(
  '/resend-otp',
  auth,
  userController.resendOTP
);

// Get user profile
router.get(
  '/profile',
  auth,
  userController.getUserProfile
);

module.exports = router;
