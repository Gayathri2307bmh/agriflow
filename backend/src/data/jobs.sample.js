// ===============================
// FILE: backend/src/data/jobs.sample.js
// PURPOSE: Sample job data for MVP (in-memory)
// NOTE: Later we will replace this with MongoDB.
// ===============================

module.exports = [
  {
    id: "J1",
    title: "Harvesting – Paddy",
    category: "Harvesting Work",
    district: "Guntur",
    wagePerDay: 650,
    durationDays: 4,
    startDate: "2026-02-10",
    locationText: "Near main road",
    workersNeeded: 10
  },
  {
    id: "J2",
    title: "Weeding – Chilli",
    category: "Crop Care & Maintenance",
    district: "Prakasam",
    wagePerDay: 550,
    durationDays: 2,
    startDate: "2026-02-09",
    locationText: "Village side farm",
    workersNeeded: 6
  },
  {
    id: "J3",
    title: "Tractor Driver",
    category: "Machinery & Equipment",
    district: "Krishna",
    wagePerDay: 900,
    durationDays: 3,
    startDate: "2026-02-11",
    locationText: "Field A-12",
    workersNeeded: 1
  }
];
