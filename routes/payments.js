const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { authenticateToken } = require('../middleware/auth');
const paystack = require('../services/paystack');
const stripe = require('../services/stripe');
const paymentConfig = require('../config/payment');
const { dbOperations } = require('../database/connection');

// Create payment intent/initialize payment
router.post('/initialize', authenticateToken, async (req, res) => {
  try {
    const { amount, currency, items, shipping_address } = req.body;
    const buyer_id = req.user.id;

    // Validate input
    if (!amount || !currency || !items || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Amount, currency, and items are required'
      });
    }

    // Generate unique order reference
    const orderReference = `CBZ_${Date.now()}_${uuidv4().slice(0, 8)}`;

    // Calculate totals including commission
    const platformCommission = (amount * paymentConfig.commission.platform) / 100;
    const processorFee = (amount * paymentConfig.commission.payment_processor) / 100;
    const totalAmount = amount + processorFee;

    // Create order record (using fallback for MVP)
    const orderData = {
      buyer_id,
      items,
      subtotal: amount,
      platform_commission: platformCommission,
      processor_fee: processorFee,
      total_amount: totalAmount,
      currency: currency.toUpperCase(),
      status: 'pending',
      reference: orderReference,
      shipping_address,
      created_at: new Date().toISOString()
    };

    // Determine payment gateway based on currency
    const gateway = currency.toLowerCase() === 'ngn' ? 'paystack' : 'stripe';
    
    let paymentResult;

    if (gateway === 'paystack') {
      paymentResult = await paystack.initializePayment({
        email: req.user.email,
        amount: totalAmount,
        currency: 'NGN',
        reference: orderReference,
        callback_url: `${req.protocol}://${req.get('host')}/payment/callback`,
        order_id: orderReference,
        brand_id: items[0]?.brand_id, // For single-brand orders
        buyer_id
      });
    } else {
      paymentResult = await stripe.createPaymentIntent({
        amount: totalAmount,
        currency: 'USD',
        order_id: orderReference,
        brand_id: items[0]?.brand_id,
        buyer_id
      });
    }

    if (paymentResult.success) {
      res.json({
        success: true,
        data: {
          order_reference: orderReference,
          gateway,
          payment_data: paymentResult.data,
          total_amount: totalAmount,
          currency: currency.toUpperCase()
        }
      });
    } else {
      res.status(400).json({
        success: false,
        message: paymentResult.error
      });
    }

  } catch (error) {
    console.error('Payment initialization error:', error);
    res.status(500).json({
      success: false,
      message: 'Payment initialization failed'
    });
  }
});

// Verify payment
router.post('/verify', authenticateToken, async (req, res) => {
  try {
    const { reference, gateway, payment_intent_id } = req.body;

    if (!reference && !payment_intent_id) {
      return res.status(400).json({
        success: false,
        message: 'Payment reference or payment intent ID is required'
      });
    }

    let verificationResult;

    if (gateway === 'paystack' && reference) {
      verificationResult = await paystack.verifyPayment(reference);
    } else if (gateway === 'stripe' && payment_intent_id) {
      verificationResult = await stripe.retrievePaymentIntent(payment_intent_id);
    } else {
      return res.status(400).json({
        success: false,
        message: 'Invalid gateway or missing payment reference'
      });
    }

    if (verificationResult.success) {
      // Update order status to completed
      // Process brand payouts
      // Send confirmation emails
      
      res.json({
        success: true,
        data: verificationResult.data,
        message: 'Payment verified successfully'
      });
    } else {
      res.status(400).json({
        success: false,
        message: verificationResult.error
      });
    }

  } catch (error) {
    console.error('Payment verification error:', error);
    res.status(500).json({
      success: false,
      message: 'Payment verification failed'
    });
  }
});

// Get payment methods for currency
router.get('/methods/:currency', authenticateToken, (req, res) => {
  const { currency } = req.params;
  const currencyUpper = currency.toUpperCase();

  const paymentMethods = {
    NGN: {
      gateway: 'paystack',
      methods: ['card', 'bank_transfer', 'ussd', 'mobile_money'],
      public_key: paymentConfig.paystack.publicKey
    },
    USD: {
      gateway: 'stripe',
      methods: ['card', 'google_pay', 'apple_pay'],
      public_key: paymentConfig.stripe.publicKey
    }
  };

  if (paymentMethods[currencyUpper]) {
    res.json({
      success: true,
      data: paymentMethods[currencyUpper]
    });
  } else {
    res.status(400).json({
      success: false,
      message: 'Currency not supported'
    });
  }
});

// Get brand payout account status
router.get('/payout-status', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'brand_owner') {
      return res.status(403).json({
        success: false,
        message: 'Only brand owners can check payout status'
      });
    }

    // For MVP, return mock data
    res.json({
      success: true,
      data: {
        ngn_account: {
          status: 'pending_setup',
          message: 'Please add your bank account details'
        },
        usd_account: {
          status: 'pending_setup',
          message: 'Please complete Stripe onboarding'
        }
      }
    });

  } catch (error) {
    console.error('Payout status error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get payout status'
    });
  }
});

// Process brand payout
router.post('/payout', authenticateToken, async (req, res) => {
  try {
    const { amount, currency } = req.body;

    if (req.user.role !== 'brand_owner') {
      return res.status(403).json({
        success: false,
        message: 'Only brand owners can request payouts'
      });
    }

    // For MVP, return success message
    res.json({
      success: true,
      message: 'Payout request submitted. Processing time: 1-3 business days.',
      data: {
        amount,
        currency,
        reference: `PAYOUT_${Date.now()}`,
        status: 'processing'
      }
    });

  } catch (error) {
    console.error('Payout error:', error);
    res.status(500).json({
      success: false,
      message: 'Payout request failed'
    });
  }
});

module.exports = router;
