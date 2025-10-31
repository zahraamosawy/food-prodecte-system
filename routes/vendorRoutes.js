const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const auth = require('../middleware/auth');
const vendorController = require('../controllers/vendorController');

// All vendor routes require authentication
router.use(auth);

// Register as a vendor
router.post(
  '/register',
  [
    body('businessName', 'Business name is required').not().isEmpty(),
    body('businessDescription', 'Business description is required').not().isEmpty(),
    body('businessAddress', 'Business address is required').not().isEmpty()
  ],
  vendorController.registerVendor
);

// Get vendor profile
router.get('/profile', vendorController.getVendorProfile);

// Update vendor profile
router.put(
  '/profile',
  [
    body('businessName', 'Business name is required').not().isEmpty(),
    body('businessDescription', 'Business description is required').not().isEmpty(),
    body('businessAddress', 'Business address is required').not().isEmpty()
  ],
  vendorController.updateVendorProfile
);

// Get vendor's products
router.get('/products', vendorController.getVendorProducts);

// Add a new product
router.post(
  '/products',
  [
    body('name', 'Product name is required').not().isEmpty(),
    body('price', 'Price is required').isNumeric(),
    body('category', 'Category is required').not().isEmpty()
  ],
  vendorController.addProduct
);

// Update a product
router.put(
  '/products/:id',
  [
    body('name', 'Product name is required').not().isEmpty(),
    body('price', 'Price is required').isNumeric(),
    body('category', 'Category is required').not().isEmpty()
  ],
  vendorController.updateProduct
);

// Delete a product
router.delete('/products/:id', vendorController.deleteProduct);

// Get vendor's orders
router.get('/orders', vendorController.getVendorOrders);

module.exports = router;
