const express = require('express');
const router = express.Router();
const { body} = require('express-validator');
const userController = require('../controllers/userController');

// Register user
router.post(
  '/register',
  [
    body('name', 'Name is required').not().isEmpty(),
    body('phone', 'Phone number is required').not().isEmpty()
  ],
  userController.register
);

// Login user
router.post(
  '/login',
  [
    body('phone', 'Phone number is required').not().isEmpty()
  ],
  userController.login
);

module.exports = router;
