const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const auth = require('../middleware/auth');
const orderController = require('../controllers/orderController');

// All order routes require authentication
router.use(auth);

// Create a new order
router.post(
  '/',
  [
    body('items', 'Items are required').isArray({ min: 1 }),
    body('items.*.productId', 'Product ID is required').not().isEmpty(),
    body('items.*.quantity', 'Quantity is required').isInt({ min: 1 }),
    body('paymentMethod', 'Payment method is required').not().isEmpty()
  ],
  orderController.createOrder
);

// Get all orders for a user
router.get('/', orderController.getUserOrders);

// Get order by ID
router.get('/:id', orderController.getOrderById);

// Cancel an order
router.put('/:id/cancel', orderController.cancelOrder);

// Update payment status
router.put(
  '/:id/payment',
  [
    body('paymentStatus', 'Payment status is required').not().isEmpty()
  ],
  orderController.updatePaymentStatus
);

module.exports = router;
