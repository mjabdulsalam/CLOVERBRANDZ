const fetch = require('node-fetch');
const paymentConfig = require('../config/payment');

class PaystackService {
  constructor() {
    this.secretKey = paymentConfig.paystack.secretKey;
    this.baseUrl = 'https://api.paystack.co';
  }

  async initializePayment(data) {
    try {
      const response = await fetch(`${this.baseUrl}/transaction/initialize`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.secretKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: data.email,
          amount: Math.round(data.amount * 100), // Convert to kobo
          currency: data.currency || 'NGN',
          reference: data.reference,
          callback_url: data.callback_url,
          metadata: {
            order_id: data.order_id,
            brand_id: data.brand_id,
            buyer_id: data.buyer_id
          }
        })
      });

      const result = await response.json();
      
      if (result.status) {
        return {
          success: true,
          data: {
            authorization_url: result.data.authorization_url,
            access_code: result.data.access_code,
            reference: result.data.reference
          }
        };
      } else {
        return {
          success: false,
          error: result.message
        };
      }
    } catch (error) {
      console.error('Paystack initialization error:', error);
      return {
        success: false,
        error: 'Payment initialization failed'
      };
    }
  }

  async verifyPayment(reference) {
    try {
      const response = await fetch(`${this.baseUrl}/transaction/verify/${reference}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${this.secretKey}`,
        }
      });

      const result = await response.json();
      
      if (result.status && result.data.status === 'success') {
        return {
          success: true,
          data: {
            reference: result.data.reference,
            amount: result.data.amount / 100, // Convert from kobo
            currency: result.data.currency,
            status: result.data.status,
            paid_at: result.data.paid_at,
            metadata: result.data.metadata
          }
        };
      } else {
        return {
          success: false,
          error: result.message || 'Payment verification failed'
        };
      }
    } catch (error) {
      console.error('Paystack verification error:', error);
      return {
        success: false,
        error: 'Payment verification failed'
      };
    }
  }

  async createTransferRecipient(data) {
    try {
      const response = await fetch(`${this.baseUrl}/transferrecipient`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.secretKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          type: 'nuban',
          name: data.account_name,
          account_number: data.account_number,
          bank_code: data.bank_code,
          currency: 'NGN'
        })
      });

      const result = await response.json();
      
      if (result.status) {
        return {
          success: true,
          recipient_code: result.data.recipient_code
        };
      } else {
        return {
          success: false,
          error: result.message
        };
      }
    } catch (error) {
      console.error('Paystack recipient creation error:', error);
      return {
        success: false,
        error: 'Recipient creation failed'
      };
    }
  }

  async initiateTransfer(data) {
    try {
      const response = await fetch(`${this.baseUrl}/transfer`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.secretKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          source: 'balance',
          amount: Math.round(data.amount * 100), // Convert to kobo
          recipient: data.recipient_code,
          reason: data.reason || 'Brand payout'
        })
      });

      const result = await response.json();
      
      if (result.status) {
        return {
          success: true,
          data: result.data
        };
      } else {
        return {
          success: false,
          error: result.message
        };
      }
    } catch (error) {
      console.error('Paystack transfer error:', error);
      return {
        success: false,
        error: 'Transfer failed'
      };
    }
  }
}

module.exports = new PaystackService();
