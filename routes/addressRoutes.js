const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const auth = require('../middleware/auth');
const addressController = require('../controllers/addressController');

// All address routes require authentication
router.use(auth);

// Get all addresses for a user
router.get('/', addressController.getUserAddresses);

// Get address by ID
router.get('/:id', addressController.getAddressById);

// Add a new address
router.post(
  '/',
  [
    body('name', 'Name is required').not().isEmpty(),
    body('phone', 'Phone is required').not().isEmpty(),
    body('addressLine1', 'Address line 1 is required').not().isEmpty(),
    body('city', 'City is required').not().isEmpty(),
    body('state', 'State is required').not().isEmpty(),
    body('postalCode', 'Postal code is required').not().isEmpty(),
    body('country', 'Country is required').not().isEmpty()
  ],
  addressController.addAddress
);

// Update an address
router.put(
  '/:id',
  [
    body('name', 'Name is required').not().isEmpty(),
    body('phone', 'Phone is required').not().isEmpty(),
    body('addressLine1', 'Address line 1 is required').not().isEmpty(),
    body('city', 'City is required').not().isEmpty(),
    body('state', 'State is required').not().isEmpty(),
    body('postalCode', 'Postal code is required').not().isEmpty(),
    body('country', 'Country is required').not().isEmpty()
  ],
  addressController.updateAddress
);

// Delete an address
router.delete('/:id', addressController.deleteAddress);

// Set address as default
router.put('/:id/default', addressController.setDefaultAddress);

module.exports = router;
