// ===============================
// FILE: backend/src/routes/auth.routes.js
// PURPOSE: OTP authentication endpoints
// ===============================

const router = require("express").Router();
const { requestOtp, verifyOtp } = require("../controllers/auth.controller");

// [POST] /api/auth/request-otp
router.post("/request-otp", requestOtp);

// [POST] /api/auth/verify-otp
router.post("/verify-otp", verifyOtp);

module.exports = router;

