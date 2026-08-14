const express = require("express");
const path = require("path");
const twilio = require("twilio");

const app = express();
const PORT = process.env.PORT || 3000;

const {
  TWILIO_ACCOUNT_SID,
  TWILIO_AUTH_TOKEN,
  TWILIO_VERIFY_SERVICE_SID
} = process.env;

if (
  !TWILIO_ACCOUNT_SID ||
  !TWILIO_AUTH_TOKEN ||
  !TWILIO_VERIFY_SERVICE_SID
) {
  console.error("Missing Twilio environment variables.");
  process.exit(1);
}

const client = twilio(
  TWILIO_ACCOUNT_SID,
  TWILIO_AUTH_TOKEN
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve your HTML/CSS files
app.use(express.static(path.join(__dirname)));

// Home
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

// Send SMS OTP
app.post("/api/send-otp", async (req, res) => {
  try {
    const { phone } = req.body;

    if (!phone || typeof phone !== "string") {
      return res.status(400).json({
        success: false,
        message: "Enter a valid phone number."
      });
    }

    // Twilio expects E.164 format, e.g. +15551234567
    if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
      return res.status(400).json({
        success: false,
        message: "Use international format, for example +15551234567."
      });
    }

    const verification =
      await client.verify.v2
        .services(TWILIO_VERIFY_SERVICE_SID)
        .verifications.create({
          to: phone,
          channel: "sms"
        });

    return res.json({
      success: true,
      status: verification.status,
      message: "Verification code sent."
    });

  } catch (error) {
    console.error("OTP send error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to send verification code."
    });
  }
});

// Verify SMS OTP
app.post("/api/verify-otp", async (req, res) => {
  try {
    const { phone, code } = req.body;

    if (!phone || !code) {
      return res.status(400).json({
        success: false,
        message: "Phone number and verification code are required."
      });
    }

    const check =
      await client.verify.v2
        .services(TWILIO_VERIFY_SERVICE_SID)
        .verificationChecks.create({
          to: phone,
          code: code
        });

    if (check.status === "approved") {
      return res.json({
        success: true,
        verified: true,
        message: "Phone number verified successfully."
      });
    }

    return res.status(400).json({
      success: false,
      verified: false,
      message: "Incorrect or expired verification code."
    });

  } catch (error) {
    console.error("OTP verification error:", error.message);

    return res.status(400).json({
      success: false,
      verified: false,
      message: "Incorrect or expired verification code."
    });
  }
});

// Render health check
app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Kello running on port ${PORT}`);
});
