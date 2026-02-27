// ===============================
// FILE: backend/src/controllers/jobs.controller.js
// PURPOSE: Jobs business logic (MVP = in-memory data)
// FILTERS (query params):
//   - district (exact match)
//   - category (exact match)
//   - minWage (number)
// ===============================

const jobs = require("../data/jobs.sample");

// [1] GET /api/jobs
function listJobs(req, res) {
  const { district, category, minWage } = req.query;

  let results = [...jobs];

  if (district) {
    results = results.filter(j => j.district.toLowerCase() === district.toLowerCase());
  }

  if (category) {
    results = results.filter(j => j.category.toLowerCase() === category.toLowerCase());
  }

  if (minWage) {
    const wageNum = Number(minWage);
    results = results.filter(j => j.wagePerDay >= wageNum);
  }

  return res.json({ ok: true, count: results.length, jobs: results });
}

// [2] GET /api/jobs/:id
function getJobById(req, res) {
  const job = jobs.find(j => j.id === req.params.id);

  if (!job) {
    return res.status(404).json({ ok: false, message: "Job not found" });
  }

  return res.json({ ok: true, job });
}

module.exports = { listJobs, getJobById };
