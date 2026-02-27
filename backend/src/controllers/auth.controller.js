// ===============================
// FILE: backend/src/controllers/auth.controller.js
// PURPOSE: OTP login logic (MVP uses a mock OTP)
// NOTES:
//   - MVP OTP is fixed: 123456
//   - Later: integrate real SMS gateway + JWT
// ===============================

const sessions = new Map(); // phone -> { otp, role, createdAt }

// [1] POST /api/auth/request-otp
// INPUT: { phone, role }
// OUTPUT: { ok, message }
function requestOtp(req, res) {
  const { phone, role } = req.body;

  if (!phone || !role) {
    return res.status(400).json({ ok: false, message: "phone and role are required" });
  }

  // Save OTP session (MVP)
  sessions.set(phone, {
    otp: "123456",
    role,
    createdAt: Date.now()
  });

  return res.json({
    ok: true,
    message: "OTP sent (MVP: use 123456)",
    phone
  });
}

// [2] POST /api/auth/verify-otp
// INPUT: { phone, otp }
// OUTPUT: { ok, token, role }
function verifyOtp(req, res) {
  const { phone, otp } = req.body;

  const record = sessions.get(phone);
  if (!record) {
    return res.status(401).json({ ok: false, message: "No OTP request found. Request OTP first." });
  }

  if (otp !== record.otp) {
    return res.status(401).json({ ok: false, message: "Invalid OTP" });
  }

  // Simple token for MVP (Later: JWT)
  const token = `token_${phone}_${Date.now()}`;

  return res.json({
    ok: true,
    token,
    role: record.role
  });
}

module.exports = { requestOtp, verifyOtp };
