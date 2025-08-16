require('dotenv').config();

// Payment gateway configuration
const paymentConfig = {
  stripe: {
    secretKey: process.env.STRIPE_SECRET_KEY || 'sk_test_placeholder',
    publicKey: process.env.STRIPE_PUBLIC_KEY || 'pk_test_placeholder',
    enabled: true
  },
  paystack: {
    secretKey: process.env.PAYSTACK_SECRET_KEY || 'sk_test_placeholder',
    publicKey: process.env.PAYSTACK_PUBLIC_KEY || 'pk_test_placeholder',
    enabled: true
  },
  // Supported currencies
  currencies: {
    NGN: {
      name: 'Nigerian Naira',
      symbol: '₦',
      gateway: 'paystack' // Default gateway for NGN
    },
    USD: {
      name: 'US Dollar',
      symbol: '$',
      gateway: 'stripe' // Default gateway for USD
    }
  },
  // Commission rates (percentage)
  commission: {
    platform: 5, // Platform commission percentage
    payment_processor: 1.5 // Payment processor fees
  }
};

module.exports = paymentConfig;
