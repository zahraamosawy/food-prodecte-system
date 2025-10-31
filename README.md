# Food Product API

This is a Node.js Express API for food product management with OTP authentication functionality.

## Features

- User registration and login with OTP verification
- JWT-based authentication
- User profile management
- Vendor management and product listing
- Order management
- Address management
- Voucher/discount system
- Admin dashboard functionality

## Prerequisites

- Node.js
- PostgreSQL

## Installation

1. Clone the repository
2. Install dependencies:
   ```
   npm install
   ```
3. Create a `.env` file with the following variables:
   ```
   PORT=5000
   DB_HOST=localhost
   DB_PORT=5432
   DB_NAME=foodproduct
   DB_USER=postgres
   DB_PASSWORD=password
   JWT_SECRET=your_jwt_secret_key_here
   JWT_EXPIRE=7d
   ```

## Running the Application

Start the server with:
```
npm start
```

For development with nodemon:
```
npm run dev
```

## Project Structure

```
project/
│
├── config/
│   └── db.js          ← Database connection configuration
│
├── controllers/
│   ├── adminController.js
│   ├── userController.js
│   ├── vendorController.js
│   ├── productController.js
│   ├── addressController.js
│   ├── orderController.js
│   └── voucherController.js
│
├── routes/
│   ├── adminRoutes.js
│   ├── userRoutes.js
│   ├── vendorRoutes.js
│   ├── productRoutes.js
│   ├── addressRoutes.js
│   ├── orderRoutes.js
│   └── voucherRoutes.js
│
└── server.js          ← Main application file
```

## API Endpoints

### Authentication Routes

- `POST /api/auth/register` - Register a new user
  - Body: { name, email, password, phone }
  - Returns: JWT token and OTP

- `POST /api/auth/login` - Login user
  - Body: { email, password }
  - Returns: JWT token and OTP

### User Routes (requires authentication header)

- `POST /api/users/verify-otp` - Verify OTP
  - Header: `x-auth-token: <JWT token>`
  - Body: { otp }
  - Returns: Success message

- `POST /api/users/resend-otp` - Resend OTP
  - Header: `x-auth-token: <JWT token>`
  - Returns: New OTP

- `GET /api/users/profile` - Get user profile
  - Header: `x-auth-token: <JWT token>`
  - Returns: User profile data

### Vendor Routes (requires authentication header)

- `POST /api/vendors/register` - Register as a vendor
  - Header: `x-auth-token: <JWT token>`
  - Body: { businessName, businessDescription, businessAddress }
  - Returns: Vendor registration status

- `GET /api/vendors/profile` - Get vendor profile
  - Header: `x-auth-token: <JWT token>`
  - Returns: Vendor profile data

- `PUT /api/vendors/profile` - Update vendor profile
  - Header: `x-auth-token: <JWT token>`
  - Body: { businessName, businessDescription, businessAddress }
  - Returns: Updated vendor profile

- `GET /api/vendors/products` - Get vendor's products
  - Header: `x-auth-token: <JWT token>`
  - Returns: List of vendor's products

- `POST /api/vendors/products` - Add a new product
  - Header: `x-auth-token: <JWT token>`
  - Body: { name, description, price, category, imageUrl, inStock }
  - Returns: Created product data

- `PUT /api/vendors/products/:id` - Update a product
  - Header: `x-auth-token: <JWT token>`
  - Body: { name, description, price, category, imageUrl, inStock }
  - Returns: Updated product data

- `DELETE /api/vendors/products/:id` - Delete a product
  - Header: `x-auth-token: <JWT token>`
  - Returns: Success message

- `GET /api/vendors/orders` - Get vendor's orders
  - Header: `x-auth-token: <JWT token>`
  - Returns: List of vendor's orders

### Product Routes

- `GET /api/products` - Get all products with optional filters
  - Query params: { category, minPrice, maxPrice, search, sortBy, page, limit }
  - Returns: List of products with pagination

- `GET /api/products/:id` - Get product by ID
  - Returns: Product details with reviews

- `GET /api/products/categories/all` - Get all product categories
  - Returns: List of categories

- `POST /api/products/:id/reviews` - Add a product review
  - Header: `x-auth-token: <JWT token>`
  - Body: { rating, comment }
  - Returns: Created review

- `PUT /api/products/:id/reviews/:reviewId` - Update a product review
  - Header: `x-auth-token: <JWT token>`
  - Body: { rating, comment }
  - Returns: Updated review

- `DELETE /api/products/:id/reviews/:reviewId` - Delete a product review
  - Header: `x-auth-token: <JWT token>`
  - Returns: Success message

### Address Routes (requires authentication header)

- `GET /api/addresses` - Get all addresses for a user
  - Header: `x-auth-token: <JWT token>`
  - Returns: List of user's addresses

- `GET /api/addresses/:id` - Get address by ID
  - Header: `x-auth-token: <JWT token>`
  - Returns: Address details

- `POST /api/addresses` - Add a new address
  - Header: `x-auth-token: <JWT token>`
  - Body: { name, phone, addressLine1, addressLine2, city, state, postalCode, country, isDefault }
  - Returns: Created address

- `PUT /api/addresses/:id` - Update an address
  - Header: `x-auth-token: <JWT token>`
  - Body: { name, phone, addressLine1, addressLine2, city, state, postalCode, country, isDefault }
  - Returns: Updated address

- `DELETE /api/addresses/:id` - Delete an address
  - Header: `x-auth-token: <JWT token>`
  - Returns: Success message

- `PUT /api/addresses/:id/default` - Set address as default
  - Header: `x-auth-token: <JWT token>`
  - Returns: Updated address

### Order Routes (requires authentication header)

- `POST /api/orders` - Create a new order
  - Header: `x-auth-token: <JWT token>`
  - Body: { addressId, items, paymentMethod, deliveryNotes }
  - Returns: Created order

- `GET /api/orders` - Get all orders for a user
  - Header: `x-auth-token: <JWT token>`
  - Query params: { status, page, limit }
  - Returns: List of user's orders with pagination

- `GET /api/orders/:id` - Get order by ID
  - Header: `x-auth-token: <JWT token>`
  - Returns: Order details with items

- `PUT /api/orders/:id/cancel` - Cancel an order
  - Header: `x-auth-token: <JWT token>`
  - Returns: Updated order

- `PUT /api/orders/:id/payment` - Update payment status
  - Header: `x-auth-token: <JWT token>`
  - Body: { paymentStatus }
  - Returns: Updated order

### Voucher Routes

- `GET /api/vouchers` - Get all active vouchers
  - Returns: List of active vouchers

- `GET /api/vouchers/code/:code` - Get voucher by code
  - Returns: Voucher details

- `POST /api/vouchers/apply` - Apply voucher to order
  - Header: `x-auth-token: <JWT token>`
  - Body: { code, orderAmount }
  - Returns: Discount amount and new total

- `POST /api/vouchers/use` - Use voucher (called after order is created)
  - Header: `x-auth-token: <JWT token>`
  - Body: { voucherId, orderId, discountAmount }
  - Returns: Success message

- `GET /api/vouchers/history` - Get user's voucher history
  - Header: `x-auth-token: <JWT token>`
  - Query params: { page, limit }
  - Returns: List of user's voucher usage with pagination

### Admin Routes (requires authentication header)

- `GET /api/admin/users` - Get all users
  - Header: `x-auth-token: <JWT token>`
  - Returns: List of all users

- `GET /api/admin/users/:id` - Get user by ID
  - Header: `x-auth-token: <JWT token>`
  - Returns: User details

- `PUT /api/admin/users/:id/status` - Update user status (activate/deactivate)
  - Header: `x-auth-token: <JWT token>`
  - Body: { isVerified }
  - Returns: Updated user

- `GET /api/admin/vendors` - Get all vendors
  - Header: `x-auth-token: <JWT token>`
  - Returns: List of all vendors

- `PUT /api/admin/vendors/:id/approve` - Approve vendor
  - Header: `x-auth-token: <JWT token>`
  - Returns: Updated vendor

- `GET /api/admin/orders` - Get all orders
  - Header: `x-auth-token: <JWT token>`
  - Returns: List of all orders

- `PUT /api/admin/orders/:id/status` - Update order status
  - Header: `x-auth-token: <JWT token>`
  - Body: { status }
  - Returns: Updated order

- `GET /api/admin/stats` - Get system statistics
  - Header: `x-auth-token: <JWT token>`
  - Returns: System statistics

## Usage Example

1. Register a new user:
   ```
   POST /api/auth/register
   {
     "name": "John Doe",
     "email": "john@example.com",
     "password": "password123",
     "phone": "1234567890"
   }
   ```

2. Verify OTP:
   ```
   POST /api/users/verify-otp
   Headers: {
     "x-auth-token": "<your_jwt_token>"
   }
   Body: {
     "otp": "123456"
   }
   ```

3. Register as a vendor:
   ```
   POST /api/vendors/register
   Headers: {
     "x-auth-token": "<your_jwt_token>"
   }
   Body: {
     "businessName": "John's Food Store",
     "businessDescription": "Fresh and organic food products",
     "businessAddress": "123 Main St, City, State"
   }
   ```

4. Add a product:
   ```
   POST /api/vendors/products
   Headers: {
     "x-auth-token": "<your_jwt_token>"
   }
   Body: {
     "name": "Organic Apples",
     "description": "Fresh and crispy organic apples",
     "price": 5.99,
     "category": "Fruits",
     "imageUrl": "https://example.com/apples.jpg",
     "inStock": true
   }
   ```

5. Create an order:
   ```
   POST /api/orders
   Headers: {
     "x-auth-token": "<your_jwt_token>"
   }
   Body: {
     "addressId": 1,
     "items": [
       {
         "productId": 1,
         "quantity": 2
       }
     ],
     "paymentMethod": "credit_card",
     "deliveryNotes": "Please deliver after 5 PM"
   }
   ```

## Notes

- In a production environment, OTPs should be sent via SMS or email services.
- For development purposes, OTPs are included in the API responses.
- OTPs expire after 10 minutes.
- The API uses PostgreSQL as the database.
- All routes that require authentication need the `x-auth-token` header with a valid JWT token.
