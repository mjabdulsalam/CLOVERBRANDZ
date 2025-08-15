-- CLOVERBRANDZ Database Schema

-- Users table with role-based authentication
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('brand_owner', 'buyer', 'admin')),
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    phone VARCHAR(20),
    is_verified BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Brand profiles for brand owners
CREATE TABLE brands (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    brand_name VARCHAR(255) NOT NULL,
    brand_logo_url VARCHAR(500),
    brand_bio TEXT,
    brand_concept TEXT,
    brand_niche VARCHAR(100),
    founded_year INTEGER,
    country VARCHAR(100),
    city VARCHAR(100),
    website_url VARCHAR(255),
    instagram_url VARCHAR(255),
    facebook_url VARCHAR(255),
    twitter_url VARCHAR(255),
    is_verified BOOLEAN DEFAULT FALSE,
    seller_score DECIMAL(3,2) DEFAULT 0.00,
    total_sales DECIMAL(15,2) DEFAULT 0.00,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Product categories
CREATE TABLE categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    icon_url VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Products
CREATE TABLE products (
    id SERIAL PRIMARY KEY,
    brand_id INTEGER REFERENCES brands(id) ON DELETE CASCADE,
    category_id INTEGER REFERENCES categories(id),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    price_ngn DECIMAL(15,2),
    price_usd DECIMAL(15,2),
    stock_quantity INTEGER DEFAULT 0,
    image_urls TEXT[], -- Array of image URLs
    is_active BOOLEAN DEFAULT TRUE,
    is_featured BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Orders
CREATE TABLE orders (
    id SERIAL PRIMARY KEY,
    buyer_id INTEGER REFERENCES users(id),
    total_amount_ngn DECIMAL(15,2),
    total_amount_usd DECIMAL(15,2),
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'shipped', 'delivered', 'cancelled')),
    payment_status VARCHAR(20) DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'failed', 'refunded')),
    shipping_address TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Order items
CREATE TABLE order_items (
    id SERIAL PRIMARY KEY,
    order_id INTEGER REFERENCES orders(id) ON DELETE CASCADE,
    product_id INTEGER REFERENCES products(id),
    brand_id INTEGER REFERENCES brands(id),
    quantity INTEGER NOT NULL,
    unit_price_ngn DECIMAL(15,2),
    unit_price_usd DECIMAL(15,2),
    total_price_ngn DECIMAL(15,2),
    total_price_usd DECIMAL(15,2),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Brand wallets for payment management
CREATE TABLE brand_wallets (
    id SERIAL PRIMARY KEY,
    brand_id INTEGER REFERENCES brands(id) ON DELETE CASCADE,
    balance_ngn DECIMAL(15,2) DEFAULT 0.00,
    balance_usd DECIMAL(15,2) DEFAULT 0.00,
    pending_clearance_ngn DECIMAL(15,2) DEFAULT 0.00,
    pending_clearance_usd DECIMAL(15,2) DEFAULT 0.00,
    total_earnings_ngn DECIMAL(15,2) DEFAULT 0.00,
    total_earnings_usd DECIMAL(15,2) DEFAULT 0.00,
    bank_account_name VARCHAR(255),
    bank_account_number VARCHAR(50),
    bank_name VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Wallet transactions
CREATE TABLE wallet_transactions (
    id SERIAL PRIMARY KEY,
    brand_id INTEGER REFERENCES brands(id),
    order_id INTEGER REFERENCES orders(id),
    transaction_type VARCHAR(20) CHECK (transaction_type IN ('credit', 'debit', 'withdrawal', 'commission')),
    amount_ngn DECIMAL(15,2) DEFAULT 0.00,
    amount_usd DECIMAL(15,2) DEFAULT 0.00,
    description TEXT,
    status VARCHAR(20) DEFAULT 'completed' CHECK (status IN ('pending', 'completed', 'failed')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Reviews and ratings
CREATE TABLE reviews (
    id SERIAL PRIMARY KEY,
    buyer_id INTEGER REFERENCES users(id),
    brand_id INTEGER REFERENCES brands(id),
    product_id INTEGER REFERENCES products(id),
    order_id INTEGER REFERENCES orders(id),
    rating INTEGER CHECK (rating >= 1 AND rating <= 5),
    review_text TEXT,
    is_verified_purchase BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Notifications
CREATE TABLE notifications (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    type VARCHAR(50) NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    action_url VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Insert default categories
INSERT INTO categories (name, description) VALUES 
('Fashion', 'Clothing, shoes, accessories'),
('Beauty', 'Cosmetics, skincare, hair care'),
('Tech', 'Electronics, gadgets, accessories'),
('Home & Decor', 'Furniture, decorations, home essentials'),
('Food & Beverages', 'Local foods, beverages, snacks'),
('Arts & Crafts', 'Handmade items, artwork, crafts'),
('Health & Wellness', 'Health products, supplements, wellness items'),
('Sports & Fitness', 'Sporting goods, fitness equipment'),
('Books & Education', 'Books, educational materials'),
('Baby & Kids', 'Children products, toys, baby items');

-- Create indexes for better performance
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_brands_user_id ON brands(user_id);
CREATE INDEX idx_products_brand_id ON products(brand_id);
CREATE INDEX idx_products_category_id ON products(category_id);
CREATE INDEX idx_orders_buyer_id ON orders(buyer_id);
CREATE INDEX idx_order_items_order_id ON order_items(order_id);
CREATE INDEX idx_order_items_brand_id ON order_items(brand_id);
CREATE INDEX idx_reviews_brand_id ON reviews(brand_id);
CREATE INDEX idx_notifications_user_id ON notifications(user_id);
