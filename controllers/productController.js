const db = require('../config/db');

// Helper function to create product-related tables if they don't exist
const createProductTables = async () => {
  try {
    // Create product categories table
    const createCategoriesTable = `
      CREATE TABLE IF NOT EXISTS categories (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) UNIQUE NOT NULL,
        description TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `;
    await db.query(createCategoriesTable);

    // Create product reviews table
    const createReviewsTable = `
      CREATE TABLE IF NOT EXISTS product_reviews (
        id SERIAL PRIMARY KEY,
        product_id INTEGER REFERENCES products(id) ON DELETE CASCADE,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        rating INTEGER CHECK (rating >= 1 AND rating <= 5),
        comment TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `;
    await db.query(createReviewsTable);

    // Insert default categories if they don't exist
    const checkCategoriesQuery = 'SELECT COUNT(*) FROM categories';
    const categoriesResult = await db.query(checkCategoriesQuery);

    if (parseInt(categoriesResult.rows[0].count) === 0) {
      const insertCategoriesQuery = `
        INSERT INTO categories (name, description) VALUES
        ('Fruits', 'Fresh and delicious fruits'),
        ('Vegetables', 'Organic and healthy vegetables'),
        ('Dairy', 'Milk, cheese, and other dairy products'),
        ('Meat', 'Fresh meat and poultry'),
        ('Bakery', 'Bread, pastries, and other baked goods'),
        ('Beverages', 'Drinks and liquids')
      `;
      await db.query(insertCategoriesQuery);
    }

    console.log('Product tables are ready');
  } catch (err) {
    console.error('Error creating product tables:', err);
  }
};

// Table creation is now handled in db.js

// Get all products with optional filters
exports.getAllProducts = async (req, res) => {
  try {
    const { category, minPrice, maxPrice, search, sortBy, page = 1, limit = 10 } = req.query;

    let query = `
      SELECT p.id, p.name, p.description, p.price, p.category, p.image_url, 
             p.in_stock, p.created_at, p.updated_at,
             u.name as vendor_name, u.businessName
      FROM products p
      JOIN users u ON p.vendor_id = u.id
      WHERE p.in_stock = TRUE
    `;

    const queryParams = [];
    let paramIndex = 1;

    // Add category filter
    if (category) {
      query += ` AND p.category = $${paramIndex}`;
      queryParams.push(category);
      paramIndex++;
    }

    // Add price range filters
    if (minPrice) {
      query += ` AND p.price >= $${paramIndex}`;
      queryParams.push(minPrice);
      paramIndex++;
    }

    if (maxPrice) {
      query += ` AND p.price <= $${paramIndex}`;
      queryParams.push(maxPrice);
      paramIndex++;
    }

    // Add search filter
    if (search) {
      query += ` AND (p.name ILIKE $${paramIndex} OR p.description ILIKE $${paramIndex})`;
      queryParams.push(`%${search}%`);
      paramIndex++;
    }

    // Add sorting
    if (sortBy) {
      switch (sortBy) {
        case 'price_low':
          query += ' ORDER BY p.price ASC';
          break;
        case 'price_high':
          query += ' ORDER BY p.price DESC';
          break;
        case 'newest':
          query += ' ORDER BY p.created_at DESC';
          break;
        case 'oldest':
          query += ' ORDER BY p.created_at ASC';
          break;
        case 'name':
          query += ' ORDER BY p.name ASC';
          break;
        default:
          query += ' ORDER BY p.created_at DESC';
      }
    } else {
      query += ' ORDER BY p.created_at DESC';
    }

    // Add pagination
    const offset = (page - 1) * limit;
    query += ` LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    queryParams.push(limit, offset);

    const result = await db.query(query, queryParams);

    // Get total count for pagination
    let countQuery = `
      SELECT COUNT(*) FROM products p
      WHERE p.in_stock = TRUE
    `;

    let countParams = [];
    let countParamIndex = 1;

    if (category) {
      countQuery += ` AND p.category = $${countParamIndex}`;
      countParams.push(category);
      countParamIndex++;
    }

    if (minPrice) {
      countQuery += ` AND p.price >= $${countParamIndex}`;
      countParams.push(minPrice);
      countParamIndex++;
    }

    if (maxPrice) {
      countQuery += ` AND p.price <= $${countParamIndex}`;
      countParams.push(maxPrice);
      countParamIndex++;
    }

    if (search) {
      countQuery += ` AND (p.name ILIKE $${countParamIndex} OR p.description ILIKE $${countParamIndex})`;
      countParams.push(`%${search}%`);
      countParamIndex++;
    }

    const countResult = await db.query(countQuery, countParams);
    const totalCount = parseInt(countResult.rows[0].count);

    res.json({
      products: result.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: totalCount,
        pages: Math.ceil(totalCount / limit)
      }
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

// Get product by ID
exports.getProductById = async (req, res) => {
  try {
    const { id } = req.params;

    const query = `
      SELECT p.id, p.name, p.description, p.price, p.category, p.image_url, 
             p.in_stock, p.created_at, p.updated_at,
             u.name as vendor_name, u.businessName, u.email as vendor_email
      FROM products p
      JOIN users u ON p.vendor_id = u.id
      WHERE p.id = $1
    `;

    const result = await db.query(query, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ msg: 'Product not found' });
    }

    // Get product reviews
    const reviewsQuery = `
      SELECT r.id, r.rating, r.comment, r.created_at,
             u.name as user_name
      FROM product_reviews r
      JOIN users u ON r.user_id = u.id
      WHERE r.product_id = $1
      ORDER BY r.created_at DESC
    `;

    const reviewsResult = await db.query(reviewsQuery, [id]);

    // Calculate average rating
    const avgRatingQuery = `
      SELECT AVG(rating) as avg_rating, COUNT(*) as review_count
      FROM product_reviews
      WHERE product_id = $1
    `;

    const avgRatingResult = await db.query(avgRatingQuery, [id]);
    const avgRating = parseFloat(avgRatingResult.rows[0].avg_rating) || 0;
    const reviewCount = parseInt(avgRatingResult.rows[0].review_count) || 0;

    const product = result.rows[0];
    product.reviews = reviewsResult.rows;
    product.avgRating = avgRating;
    product.reviewCount = reviewCount;

    res.json(product);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

// Get all categories
exports.getCategories = async (req, res) => {
  try {
    const query = 'SELECT * FROM categories ORDER BY name';
    const result = await db.query(query);
    res.json(result.rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

// Add a product review
exports.addProductReview = async (req, res) => {
  try {
    const { id } = req.params;
    const { rating, comment } = req.body;
    const userId = req.user.id;

    // Check if product exists
    const productQuery = 'SELECT id FROM products WHERE id = $1';
    const productResult = await db.query(productQuery, [id]);

    if (productResult.rows.length === 0) {
      return res.status(404).json({ msg: 'Product not found' });
    }

    // Check if user already reviewed this product
    const checkReviewQuery = 'SELECT id FROM product_reviews WHERE product_id = $1 AND user_id = $2';
    const checkReviewResult = await db.query(checkReviewQuery, [id, userId]);

    if (checkReviewResult.rows.length > 0) {
      return res.status(400).json({ msg: 'You have already reviewed this product' });
    }

    // Add review
    const insertQuery = `
      INSERT INTO product_reviews (product_id, user_id, rating, comment)
      VALUES ($1, $2, $3, $4)
      RETURNING id, rating, comment, created_at
    `;

    const result = await db.query(insertQuery, [id, userId, rating, comment]);

    res.status(201).json({
      msg: 'Review added successfully',
      review: result.rows[0]
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

// Update a product review
exports.updateProductReview = async (req, res) => {
  try {
    const { id, reviewId } = req.params;
    const { rating, comment } = req.body;
    const userId = req.user.id;

    // Check if review exists and belongs to user
    const checkReviewQuery = 'SELECT id FROM product_reviews WHERE id = $1 AND product_id = $2 AND user_id = $3';
    const checkReviewResult = await db.query(checkReviewQuery, [reviewId, id, userId]);

    if (checkReviewResult.rows.length === 0) {
      return res.status(404).json({ msg: 'Review not found' });
    }

    // Update review
    const updateQuery = `
      UPDATE product_reviews 
      SET rating = $1, comment = $2
      WHERE id = $3 AND product_id = $4 AND user_id = $5
      RETURNING id, rating, comment, created_at
    `;

    const result = await db.query(updateQuery, [rating, comment, reviewId, id, userId]);

    res.json({
      msg: 'Review updated successfully',
      review: result.rows[0]
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

// Delete a product review
exports.deleteProductReview = async (req, res) => {
  try {
    const { id, reviewId } = req.params;
    const userId = req.user.id;

    // Check if review exists and belongs to user
    const checkReviewQuery = 'SELECT id FROM product_reviews WHERE id = $1 AND product_id = $2 AND user_id = $3';
    const checkReviewResult = await db.query(checkReviewQuery, [reviewId, id, userId]);

    if (checkReviewResult.rows.length === 0) {
      return res.status(404).json({ msg: 'Review not found' });
    }

    // Delete review
    await db.query('DELETE FROM product_reviews WHERE id = $1', [reviewId]);

    res.json({ msg: 'Review deleted successfully' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};
