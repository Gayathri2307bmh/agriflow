// ===============================
// FILE: backend/src/routes/jobs.routes.js
// PURPOSE: Job list + job details endpoints
// ===============================

const router = require("express").Router();
const { listJobs, getJobById } = require("../controllers/jobs.controller");

// [GET] /api/jobs?district=&category=&minWage=
router.get("/", listJobs);

// [GET] /api/jobs/:id
router.get("/:id", getJobById);

module.exports = router;
