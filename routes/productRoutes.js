const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const auth = require('../middleware/auth');
const productController = require('../controllers/productController');

// Get all products with optional filters
router.get('/', productController.getAllProducts);

// Get product by ID
router.get('/:id', productController.getProductById);

// Get all categories
router.get('/categories/all', productController.getCategories);

// Add a product review (requires authentication)
router.post(
  '/:id/reviews',
  [
    auth,
    body('rating', 'Rating is required and must be between 1 and 5').isInt({ min: 1, max: 5 }),
    body('comment', 'Comment is required').not().isEmpty()
  ],
  productController.addProductReview
);

// Update a product review (requires authentication)
router.put(
  '/:id/reviews/:reviewId',
  [
    auth,
    body('rating', 'Rating is required and must be between 1 and 5').isInt({ min: 1, max: 5 }),
    body('comment', 'Comment is required').not().isEmpty()
  ],
  productController.updateProductReview
);

// Delete a product review (requires authentication)
router.delete('/:id/reviews/:reviewId', auth, productController.deleteProductReview);

module.exports = router;
