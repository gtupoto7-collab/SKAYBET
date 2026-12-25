const express = require("express");
const { getPayment, confirmPayment } = require("./paymentStore");
const { hasEvent, rememberEvent } = require("./webhookStore");
const { verifyHmac } = require("./webhookSecurity");

const router = express.Router();

router.post(
  "/webhook",
  express.raw({ type: "application/json" }),
  (req, res) => {
    try {
      const secret = process.env.PAYMENT_WEBHOOK_SECRET || "";
      if (!secret) {
        return res.status(503).json({
          ok: false,
          error: "WEBHOOK_SECRET_NOT_CONFIGURED"
        });
      }

      const rawBody = Buffer.isBuffer(req.body)
        ? req.body.toString("utf8")
        : typeof req.body === "string"
        ? req.body
        : JSON.stringify(req.body || {});

      const signature = req.headers["x-payment-signature"];
      if (!verifyHmac(rawBody, signature, secret)) {
        return res.status(401).json({
          ok: false,
          error: "INVALID_WEBHOOK_SIGNATURE"
        });
      }

      const event = JSON.parse(rawBody);
      if (!event || !event.eventId) {
        return res.status(400).json({
          ok: false,
          error: "EVENT_ID_REQUIRED"
        });
      }

      if (hasEvent(event.eventId)) {
        return res.json({ ok: true, duplicate: true });
      }

      if (event.type !== "payment.confirmed") {
        rememberEvent(
          event.eventId,
          event.provider || "unknown",
          event.type || "unknown",
          event.paymentId || null
        );
        return res.json({ ok: true, ignored: true });
      }

      if (!event.paymentId) {
        return res.status(400).json({
          ok: false,
          error: "PAYMENT_ID_REQUIRED"
        });
      }

      const payment = getPayment(event.paymentId);
      if (!payment) {
        return res.status(404).json({
          ok: false,
          error: "PAYMENT_NOT_FOUND"
        });
      }

      const confirmed = confirmPayment(
        payment.id,
        event.provider || "payment_provider",
        event.providerPaymentId || null
      );

      rememberEvent(
        event.eventId,
        event.provider || "payment_provider",
        event.type,
        payment.id
      );

      return res.json({
        ok: true,
        payment: {
          id: confirmed.id,
          status: confirmed.status,
          confirmedAt: confirmed.confirmedAt
        }
      });
    } catch (error) {
      console.error("PAYMENT WEBHOOK ERROR:", error);
      return res.status(500).json({
        ok: false,
        error: "WEBHOOK_PROCESSING_ERROR"
      });
    }
  }
);

module.exports = router;
