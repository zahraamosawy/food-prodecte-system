const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const auth = require('../middleware/auth');
const voucherController = require('../controllers/voucherController');

// Get all active vouchers (no authentication required)
router.get('/', voucherController.getAllVouchers);

// Get voucher by code (no authentication required)
router.get('/code/:code', voucherController.getVoucherByCode);

// Apply voucher to order (requires authentication)
router.post(
  '/apply',
  [
    auth,
    body('code', 'Voucher code is required').not().isEmpty(),
    body('orderAmount', 'Order amount is required').isNumeric()
  ],
  voucherController.applyVoucher
);

// Use voucher (requires authentication)
router.post(
  '/use',
  [
    auth,
    body('voucherId', 'Voucher ID is required').not().isEmpty(),
    body('orderId', 'Order ID is required').not().isEmpty(),
    body('discountAmount', 'Discount amount is required').isNumeric()
  ],
  voucherController.useVoucher
);

// Get user's voucher history (requires authentication)
router.get('/history', auth, voucherController.getUserVoucherHistory);

module.exports = router;
