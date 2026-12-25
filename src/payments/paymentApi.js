const express = require("express");
const {
  createPayment,
  getPayment,
  listPayments
} = require("./paymentStore");

const router = express.Router();

router.post("/create", (req, res) => {
  try {
    const payment = createPayment(req.body || {});
    res.status(201).json({
      ok: true,
      payment: {
        id: payment.id,
        amount: payment.amount,
        currency: payment.currency,
        status: payment.status,
        createdAt: payment.createdAt
      },
      checkoutRequired: true
    });
  } catch (error) {
    res.status(400).json({
      ok: false,
      error: error.message
    });
  }
});

router.get("/:id", (req, res) => {
  const payment = getPayment(req.params.id);
  if (!payment) {
    return res.status(404).json({ ok: false, error: "PAYMENT_NOT_FOUND" });
  }
  res.json({ ok: true, payment });
});

router.get("/user/:userId", (req, res) => {
  res.json({ ok: true, payments: listPayments(req.params.userId) });
});

module.exports = router;
