// Fallback in-memory data store for development when database is not available
const bcrypt = require('bcryptjs');

// In-memory storage
const users = new Map();
const brands = new Map();
const sessions = new Map();

let userIdCounter = 1;
let brandIdCounter = 1;

class FallbackDB {
  // User operations
  async createUser(userData) {
    // Handle both password and password_hash for compatibility
    const hashedPassword = userData.password_hash || await bcrypt.hash(userData.password, 12);
    const user = {
      id: userIdCounter++,
      email: userData.email.toLowerCase(),
      password_hash: hashedPassword,
      role: userData.role,
      first_name: userData.first_name,
      last_name: userData.last_name,
      phone: userData.phone || null,
      is_verified: false,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    
    users.set(user.id, user);
    return user;
  }

  async findUserByEmail(email) {
    for (const user of users.values()) {
      if (user.email === email.toLowerCase()) {
        return user;
      }
    }
    return null;
  }

  async verifyPassword(password, hash) {
    return await bcrypt.compare(password, hash);
  }

  async findUserById(id) {
    return users.get(id) || null;
  }

  // Brand operations
  async createBrand(brandData) {
    const brand = {
      id: brandIdCounter++,
      user_id: brandData.user_id,
      brand_name: brandData.brand_name,
      brand_bio: brandData.brand_bio || null,
      brand_concept: brandData.brand_concept || null,
      brand_niche: brandData.brand_niche || null,
      founded_year: brandData.founded_year || null,
      country: brandData.country || null,
      city: brandData.city || null,
      brand_logo_url: null,
      website_url: null,
      instagram_url: null,
      facebook_url: null,
      twitter_url: null,
      is_verified: false,
      seller_score: 0.0,
      total_sales: 0.0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    
    brands.set(brand.id, brand);
    return brand;
  }

  async findBrandByUserId(userId) {
    for (const brand of brands.values()) {
      if (brand.user_id === userId) {
        return brand;
      }
    }
    return null;
  }

  // Session operations
  async createSession(userId, token) {
    sessions.set(token, {
      user_id: userId,
      created_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() // 7 days
    });
  }

  async findSession(token) {
    return sessions.get(token) || null;
  }

  async deleteSession(token) {
    sessions.delete(token);
  }

  // Get stats for demo purposes
  getStats() {
    return {
      total_users: users.size,
      total_brands: brands.size,
      total_sessions: sessions.size
    };
  }

  // Demo data
  async seedDemoData() {
    // Create demo brand owner
    const demoUser = await this.createUser({
      email: 'demo@cloverbrandz.com',
      password: 'demo123',
      role: 'brand_owner',
      first_name: 'Demo',
      last_name: 'Brand',
      phone: '+234 xxx xxx xxxx'
    });

    await this.createBrand({
      user_id: demoUser.id,
      brand_name: 'Demo African Fashion',
      brand_bio: 'Premium African prints and contemporary fashion designs',
      brand_concept: 'Bringing traditional African fashion to the modern world',
      brand_niche: 'Fashion',
      founded_year: 2023,
      country: 'Nigeria',
      city: 'Lagos'
    });

    // Create demo buyer
    await this.createUser({
      email: 'buyer@cloverbrandz.com',
      password: 'demo123',
      role: 'buyer',
      first_name: 'Demo',
      last_name: 'Customer',
      phone: '+234 xxx xxx xxxx'
    });

    console.log('✅ Demo data seeded successfully');
  }
}

module.exports = new FallbackDB();
