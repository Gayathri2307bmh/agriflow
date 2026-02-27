// ===============================
// FILE: backend/src/middleware/auth.js
// PURPOSE: Simple bearer-style auth middleware for MVP
// NOTES:
//  - Expects `Authorization` header carrying the token produced by
//    the MVP auth flow (format: `token_<phone>_<timestamp>`).
//  - On valid token, sets `req.user = { phone }` and calls `next()`.
//  - On missing/invalid token, responds with 401.
// ===============================

function verifyAuth(req, res, next) {
	const auth = req.headers.authorization || "";
	if (!auth) return res.status(401).json({ ok: false, message: "Authorization header required" });

	// Accept either raw token or "Bearer <token>"
	const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : auth.trim();
	if (!token.startsWith("token_")) {
		return res.status(401).json({ ok: false, message: "Invalid token" });
	}

	// token format: token_<phone>_<timestamp>
	const parts = token.split("_");
	if (parts.length < 3) return res.status(401).json({ ok: false, message: "Invalid token format" });

	const phone = parts[1];
	req.user = { phone };
	next();
}

module.exports = verifyAuth;
