const express = require("express");

const {
  createCheckoutRequest
} = require("./checkoutService");

const router = express.Router();

router.post("/checkout", (req, res) => {
  try {
    const {
      userId,
      amount,
      currency
    } = req.body || {};

    const result = createCheckoutRequest({
      userId,
      amount,
      currency
    });

    res.status(201).json({
      ok: true,
      payment: result
    });

  } catch (error) {
    res.status(400).json({
      ok: false,
      error: error.message
    });
  }
});

module.exports = router;
