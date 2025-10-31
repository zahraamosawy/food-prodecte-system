const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const adminController = require('../controllers/adminController');

// All admin routes require authentication
router.use(auth);

// Get all users
router.get('/users', adminController.getAllUsers);

// Get user by ID
router.get('/users/:id', adminController.getUserById);

// Update user status (activate/deactivate)
router.put('/users/:id/status', adminController.updateUserStatus);

// Get all vendors
router.get('/vendors', adminController.getAllVendors);

// Approve vendor
router.put('/vendors/:id/approve', adminController.approveVendor);

// Get all orders
router.get('/orders', adminController.getAllOrders);

// Update order status
router.put('/orders/:id/status', adminController.updateOrderStatus);

// Get system statistics
router.get('/stats', adminController.getSystemStats);

module.exports = router;
