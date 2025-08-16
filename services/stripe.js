const stripe = require('stripe');
const paymentConfig = require('../config/payment');

class StripeService {
  constructor() {
    this.stripe = stripe(paymentConfig.stripe.secretKey);
  }

  async createPaymentIntent(data) {
    try {
      const paymentIntent = await this.stripe.paymentIntents.create({
        amount: Math.round(data.amount * 100), // Convert to cents
        currency: data.currency || 'usd',
        metadata: {
          order_id: data.order_id,
          brand_id: data.brand_id,
          buyer_id: data.buyer_id
        },
        automatic_payment_methods: {
          enabled: true,
        },
      });

      return {
        success: true,
        data: {
          client_secret: paymentIntent.client_secret,
          payment_intent_id: paymentIntent.id
        }
      };
    } catch (error) {
      console.error('Stripe payment intent error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async retrievePaymentIntent(paymentIntentId) {
    try {
      const paymentIntent = await this.stripe.paymentIntents.retrieve(paymentIntentId);
      
      return {
        success: true,
        data: {
          id: paymentIntent.id,
          amount: paymentIntent.amount / 100, // Convert from cents
          currency: paymentIntent.currency,
          status: paymentIntent.status,
          metadata: paymentIntent.metadata
        }
      };
    } catch (error) {
      console.error('Stripe retrieve payment intent error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async createConnectedAccount(data) {
    try {
      const account = await this.stripe.accounts.create({
        type: 'express',
        country: data.country || 'US',
        email: data.email,
        business_type: 'individual',
        metadata: {
          brand_id: data.brand_id,
          user_id: data.user_id
        }
      });

      return {
        success: true,
        account_id: account.id
      };
    } catch (error) {
      console.error('Stripe account creation error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async createAccountLink(accountId, refreshUrl, returnUrl) {
    try {
      const accountLink = await this.stripe.accountLinks.create({
        account: accountId,
        refresh_url: refreshUrl,
        return_url: returnUrl,
        type: 'account_onboarding',
      });

      return {
        success: true,
        url: accountLink.url
      };
    } catch (error) {
      console.error('Stripe account link error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async createTransfer(data) {
    try {
      const transfer = await this.stripe.transfers.create({
        amount: Math.round(data.amount * 100), // Convert to cents
        currency: data.currency || 'usd',
        destination: data.destination_account,
        metadata: {
          order_id: data.order_id,
          brand_id: data.brand_id
        }
      });

      return {
        success: true,
        data: transfer
      };
    } catch (error) {
      console.error('Stripe transfer error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async retrieveAccount(accountId) {
    try {
      const account = await this.stripe.accounts.retrieve(accountId);
      
      return {
        success: true,
        data: {
          id: account.id,
          charges_enabled: account.charges_enabled,
          payouts_enabled: account.payouts_enabled,
          details_submitted: account.details_submitted
        }
      };
    } catch (error) {
      console.error('Stripe retrieve account error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }
}

module.exports = new StripeService();
