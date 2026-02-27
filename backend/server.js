// backend/server.js
const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = process.env.PORT || 4000;

// Simple auth middleware (sets req.user = { phone })
const verifyAuth = require("./src/middleware/auth");

app.use(cors());
app.use(express.json());

// Serve your frontend folder (adjust if your folder name differs)
const frontendPath = path.join(__dirname, "..", "frontend");
app.use(express.static(frontendPath));

/* ---------------------------
   Tiny JSON "DB" (file-based)
----------------------------*/
const dataDir = path.join(__dirname, "src", "data");
const jobsFile = path.join(dataDir, "jobs.json");
const applicationsFile = path.join(dataDir, "applications.json");
const usersFile = path.join(dataDir, "users.json");

const VALID_ROLES = new Set(["worker", "farmer"]);

function ensureFile(filePath, defaultData) {
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, JSON.stringify(defaultData, null, 2), "utf-8");
  }
}

function readJSON(filePath) {
  ensureFile(filePath, []);
  const raw = fs.readFileSync(filePath, "utf-8");
  try {
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

function writeJSON(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf-8");
}

ensureFile(jobsFile, []);
ensureFile(applicationsFile, []);
ensureFile(usersFile, []);

function findUser(phone) {
  const users = readJSON(usersFile);
  return users.find((u) => String(u.phone || "").trim() === String(phone || "").trim());
}

function getRequesterUser(req) {
  const phone = String(req.user?.phone || "").trim();
  if (!phone) return null;
  return findUser(phone) || null;
}

function normalizeRole(role) {
  const normalized = String(role || "").trim().toLowerCase();
  return VALID_ROLES.has(normalized) ? normalized : "";
}

function createUser({ name, phone, role }) {
  const users = readJSON(usersFile);
  const existing = users.find((u) => String(u.phone || "").trim() === String(phone || "").trim());
  if (existing) return null;
  const normalizedRole = normalizeRole(role);
  if (!normalizedRole) return null;
  const user = {
    id: "user_" + Date.now(),
    name: String(name || "").trim(),
    phone: String(phone || "").trim(),
    role: normalizedRole,
    createdAt: Date.now(),
  };
  users.push(user);
  writeJSON(usersFile, users);
  return user;
}

function normalizeApplication(app) {
  return {
    ...app,
    status: app.status || "pending",
  };
}

/* ---------------------------
   API: Auth (MVP OTP)
----------------------------*/
const otpSessions = new Map(); // phone -> { otp, role, createdAt }

app.post("/api/auth/request-otp", (req, res) => {
  const { phone, role } = req.body;
  if (!phone) {
    return res.status(400).json({ message: "phone is required." });
  }

  // Login is only allowed for registered users.
  const user = findUser(phone);
  if (!user) {
    return res.status(404).json({ message: "No account found for this phone. Please sign up first." });
  }

  const resolvedRole = user.role;
  const requestedRole = normalizeRole(role);
  if (requestedRole && requestedRole !== resolvedRole) {
    return res.status(400).json({ message: `This phone is registered as ${resolvedRole}. Use the correct role.` });
  }

  otpSessions.set(String(phone).trim(), {
    otp: "123456",
    role: String(resolvedRole).trim(),
    createdAt: Date.now(),
  });

  return res.json({ ok: true, message: "OTP sent (MVP: use 123456).", role: resolvedRole });
});

app.post("/api/auth/verify-otp", (req, res) => {
  const { phone, otp } = req.body;
  const key = String(phone || "").trim();
  const record = otpSessions.get(key);

  if (!record) {
    return res.status(401).json({ message: "No OTP request found. Request OTP first." });
  }
  if (String(otp || "").trim() !== record.otp) {
    return res.status(401).json({ message: "Invalid OTP." });
  }

  const token = `token_${key}_${Date.now()}`;
  // If there's a registered user, return their role (ensures server-side role) else fallback to session role
  const user = findUser(phone);
  const roleToReturn = user ? user.role : record.role;
  return res.json({ ok: true, token, role: roleToReturn });
});

// Signup endpoint - create a user record (MVP, file-based)
app.post("/api/signup", (req, res) => {
  const { name, phone, role } = req.body;
  const normalizedRole = normalizeRole(role);
  if (!name || !phone || !normalizedRole) {
    return res.status(400).json({ message: "name, phone and valid role are required." });
  }

  const existing = findUser(phone);
  if (existing) return res.status(409).json({ message: "Phone already registered." });

  const user = createUser({ name, phone, role: normalizedRole });
  if (!user) return res.status(500).json({ message: "Failed to create user." });

  return res.status(201).json({ ok: true, user });
});

/* ---------------------------
   API: Jobs
----------------------------*/

// Get all jobs
app.get("/api/jobs", (req, res) => {
  const jobs = readJSON(jobsFile);
  // Latest first
  jobs.sort((a, b) => b.createdAt - a.createdAt);
  res.json(jobs);
});

// Create a job (Farmer posts)
// Create a job (Farmer posts) - protected
app.post("/api/jobs", verifyAuth, (req, res) => {
  const { title, location, wage, duration, workersNeeded } = req.body;
  const requester = getRequesterUser(req);
  if (!requester) return res.status(401).json({ message: "User not found for this token." });
  if (requester.role !== "farmer") {
    return res.status(403).json({ message: "Only farmers can post jobs." });
  }
  const farmerPhone = requester.phone || "";

  // Basic validation
  if (!title || !location || wage === undefined || !duration || workersNeeded === undefined) {
    return res.status(400).json({ message: "All fields are required." });
  }
  const wageNum = Number(wage);
  const workersNum = Number(workersNeeded);

  if (Number.isNaN(wageNum) || wageNum <= 0) {
    return res.status(400).json({ message: "Wage must be a positive number." });
  }
  if (Number.isNaN(workersNum) || workersNum < 1) {
    return res.status(400).json({ message: "Workers needed must be at least 1." });
  }

  const jobs = readJSON(jobsFile);

  const newJob = {
    id: "job_" + Date.now(),
    title: String(title).trim(),
    location: String(location).trim(),
    wage: wageNum,
    duration: String(duration).trim(),
    workersNeeded: workersNum,
    farmerPhone: String(farmerPhone || "").trim(),
    createdAt: Date.now(),
  };

  jobs.push(newJob);
  writeJSON(jobsFile, jobs);

  res.status(201).json(newJob);
});

// Get jobs posted by a specific farmer
app.get("/api/jobs/farmer/:phone", verifyAuth, (req, res) => {
  const requester = getRequesterUser(req);
  if (!requester) return res.status(401).json({ message: "User not found for this token." });
  if (requester.role !== "farmer") {
    return res.status(403).json({ message: "Only farmers can view posted jobs." });
  }
  const phone = String(req.params.phone || "").trim();
  const requesterPhone = String(req.user?.phone || "").trim();
  if (!phone || requesterPhone !== phone) {
    return res.status(403).json({ message: "Not authorized to view these jobs." });
  }
  const jobs = readJSON(jobsFile)
    .filter((j) => String(j.farmerPhone || "").trim() === phone)
    .sort((a, b) => b.createdAt - a.createdAt);
  res.json({ ok: true, count: jobs.length, jobs });
});

/* ---------------------------
   API: Applications
----------------------------*/

// Worker applies to a job
app.post("/api/applications", verifyAuth, (req, res) => {
  const requester = getRequesterUser(req);
  if (!requester) return res.status(401).json({ message: "User not found for this token." });
  if (requester.role !== "worker") {
    return res.status(403).json({ message: "Only workers can apply to jobs." });
  }
  const { jobId, workerName, phone } = req.body;
  const requesterPhone = String(req.user?.phone || "").trim();
  if (!requesterPhone || requesterPhone !== String(phone || "").trim()) {
    return res.status(403).json({ message: "Not authorized to apply with this phone number." });
  }

  if (!jobId || !workerName || !phone) {
    return res.status(400).json({ message: "jobId, workerName, phone are required." });
  }

  const jobs = readJSON(jobsFile);
  const jobExists = jobs.some((j) => j.id === jobId);
  if (!jobExists) return res.status(404).json({ message: "Job not found." });

  const apps = readJSON(applicationsFile);

  // Prevent duplicate apply (same phone for same job)
  const already = apps.some((a) => a.jobId === jobId && a.phone === phone);
  if (already) return res.status(409).json({ message: "You already applied to this job." });

  const newApp = {
    id: "app_" + Date.now(),
    jobId,
    workerName: String(workerName).trim(),
    phone: String(phone).trim(),
    status: "pending",
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  apps.push(newApp);
  writeJSON(applicationsFile, apps);

  res.status(201).json(newApp);
});

// Farmer sees applicants for a job
app.get("/api/jobs/:jobId/applicants", verifyAuth, (req, res) => {
  const requester = getRequesterUser(req);
  if (!requester) return res.status(401).json({ message: "User not found for this token." });
  if (requester.role !== "farmer") {
    return res.status(403).json({ message: "Only farmers can view applicants." });
  }
  const { jobId } = req.params;
  const jobs = readJSON(jobsFile);
  const job = jobs.find((j) => j.id === jobId);
  const requesterPhone = String(req.user?.phone || "").trim();
  if (!job || String(job.farmerPhone || "").trim() !== requesterPhone) {
    return res.status(403).json({ message: "Not authorized to view applicants for this job." });
  }

  const apps = readJSON(applicationsFile)
    .map(normalizeApplication)
    .filter((a) => a.jobId === jobId);
  apps.sort((a, b) => b.createdAt - a.createdAt);
  res.json(apps);
});

// Farmer accepts/rejects an application
// Farmer accepts/rejects an application (protected)
app.patch("/api/applications/:appId/status", verifyAuth, (req, res) => {
  const requester = getRequesterUser(req);
  if (!requester) return res.status(401).json({ message: "User not found for this token." });
  if (requester.role !== "farmer") {
    return res.status(403).json({ message: "Only farmers can update application status." });
  }
  const { appId } = req.params;
  const { status } = req.body;
  const normalizedStatus = String(status || "").trim().toLowerCase();
  const allowed = new Set(["pending", "accepted", "rejected"]);

  if (!allowed.has(normalizedStatus)) {
    return res.status(400).json({ message: "status must be pending, accepted, or rejected." });
  }

  const apps = readJSON(applicationsFile).map(normalizeApplication);
  const idx = apps.findIndex((a) => a.id === appId);
  if (idx === -1) return res.status(404).json({ message: "Application not found." });

  // Ensure the requester is the farmer who posted the job
  const jobs = readJSON(jobsFile);
  const job = jobs.find((j) => j.id === apps[idx].jobId);
  const requesterPhone = req.user?.phone || "";
  if (!job || String(job.farmerPhone || "").trim() !== String(requesterPhone).trim()) {
    return res.status(403).json({ message: "Not authorized to modify this application." });
  }

  apps[idx].status = normalizedStatus;
  apps[idx].updatedAt = Date.now();
  if (normalizedStatus === "accepted") apps[idx].acceptedAt = Date.now();

  writeJSON(applicationsFile, apps);
  res.json({ ok: true, application: apps[idx] });
});

// Worker sees their applications with job + farmer details
app.get("/api/applications/worker/:phone", verifyAuth, (req, res) => {
  const requester = getRequesterUser(req);
  if (!requester) return res.status(401).json({ message: "User not found for this token." });
  if (requester.role !== "worker") {
    return res.status(403).json({ message: "Only workers can view worker applications." });
  }
  const workerPhone = String(req.params.phone || "").trim();
  const requesterPhone = String(req.user?.phone || "").trim();
  if (!workerPhone || requesterPhone !== workerPhone) {
    return res.status(403).json({ message: "Not authorized to view these applications." });
  }
  const jobs = readJSON(jobsFile);
  const apps = readJSON(applicationsFile)
    .map(normalizeApplication)
    .filter((a) => a.phone === workerPhone)
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((a) => {
      const job = jobs.find((j) => j.id === a.jobId);
      return {
        ...a,
        job: job
          ? {
              id: job.id,
              title: job.title,
              location: job.location,
              wage: job.wage,
              duration: job.duration,
              workersNeeded: job.workersNeeded,
              farmerPhone: job.farmerPhone || "",
            }
          : null,
      };
    });

  res.json({ ok: true, count: apps.length, applications: apps });
});

// Simple health check
app.get("/api/health", (req, res) => res.json({ ok: true }));

// Default route -> open frontend index
app.get("/", (req, res) => {
  res.sendFile(path.join(frontendPath, "index.html"));
});

app.listen(PORT, () => {
  console.log(`✅ Server running at http://localhost:${PORT}`);
});
