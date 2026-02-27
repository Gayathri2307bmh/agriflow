// ===============================
// FILE: frontend/app.js
// PURPOSE: Shared frontend helpers + header (auth + language) + sidebar
// ===============================

"use strict";

// ---------- [1] Config ----------
const API_BASE = "http://localhost:4000";

// ---------- [2] Session helpers ----------
function setSession({ token, role, phone, name }) {
  localStorage.setItem("token", token || "");
  localStorage.setItem("role", role || "");
  localStorage.setItem("phone", phone || "");
  if (name !== undefined) localStorage.setItem("name", name || "");
}

function getToken() { return localStorage.getItem("token") || ""; }
function getRole()  { return localStorage.getItem("role") || ""; }
function getPhone() { return localStorage.getItem("phone") || ""; }
function getName()  { return localStorage.getItem("name") || ""; }

function getDashboardByRole(role) {
  return String(role || "").toLowerCase() === "farmer" ? "farmers.html" : "workers.html";
}

// Redirect if not logged in
function requireLogin(redirectTo = "login.html") {
  const token = getToken();
  const phone = getPhone();
  if (!token || !phone) {
    window.location.href = redirectTo;
    return false;
  }
  return true;
}

function requireRole(role, redirectTo = null) {
  if (!requireLogin()) return false;
  const currentRole = String(getRole() || "").toLowerCase();
  const expectedRole = String(role || "").toLowerCase();
  if (!expectedRole || currentRole === expectedRole) return true;
  window.location.href = redirectTo || getDashboardByRole(currentRole);
  return false;
}

function goToDashboard() {
  if (!requireLogin()) return;
  window.location.href = getDashboardByRole(getRole());
}

// ---------- [3] API helper ----------
async function api(path, options = {}) {
  const headers = options.headers ? { ...options.headers } : {};
  headers["Content-Type"] = "application/json";

  const token = getToken();
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) throw new Error(data.message || "Request failed");
  return data;
}

// ---------- [4] DOM helper ----------
function $(id) {
  return document.getElementById(id);
}

function escapeHTML(str) {
  return String(str || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

// ---------- [5] Navigation ----------
function nav(page) {
  window.location.href = page;
}

function ensureHomeOption() {
  if (document.getElementById("homeFab")) return;

  const page = (location.pathname.split("/").pop() || "").toLowerCase();
  if (page === "index.html" || page === "") return;

  const link = document.createElement("a");
  link.id = "homeFab";
  link.className = "home-fab";
  link.href = "index.html";
  link.textContent = "Home";
  link.setAttribute("aria-label", "Back to home");
  document.body.appendChild(link);
}

// ---------- [6] Language ----------
function getLang() {
  return localStorage.getItem("lang") || "en";
}

function setLang(lang) {
  localStorage.setItem("lang", lang);
  window.location.reload();
}

// ✅ Language menu toggle
function toggleLangMenu(e) {
  e.stopPropagation();
  const menu = document.getElementById("langMenu");
  if (menu) menu.classList.toggle("open");
}

// ---------- [7] Logout ----------
function logout(redirectTo = "index.html") {
  const lang = getLang(); // keep language
  localStorage.clear();
  localStorage.setItem("lang", lang);
  window.location.href = redirectTo;
}

// ---------- [8] Header UI ----------
function renderHeaderControls(opts = {}) {
  const host = $("headerRight");
  if (!host) return;

  const token = getToken();
  const lang = getLang();
  const { hideLogin = false, hideSignup = false } = opts;

  host.className = "header-right";

  // ✅ Button-style language switcher
  const langButton = `
    <div class="menu" id="langMenu">
      <button class="icon-btn"
              type="button"
              aria-label="Language"
              onclick="toggleLangMenu(event)">
        ${lang.toUpperCase()}
      </button>

      <div class="dropdown" role="menu">
        <button class="dropdown-btn signup" type="button" onclick="setLang('en')">English</button>
        <button class="dropdown-btn signup" type="button" onclick="setLang('te')">తెలుగు</button>
        <button class="dropdown-btn signup" type="button" onclick="setLang('hi')">हिंदी</button>
      </div>
    </div>
  `;

  // ---------- LOGGED OUT ----------
  if (!token) {
    host.innerHTML = `
      ${langButton}

      <div class="menu" id="userMenu">
        <button
          class="avatar-btn avatar-css"
          id="avatarBtn"
          type="button"
          aria-label="User menu">
        </button>

        <div class="dropdown" id="userDropdown" role="menu">
          <div class="muted">Account</div>

          <button class="dropdown-btn signup" type="button" onclick="nav('login.html')">
            Login
          </button>
          <button class="dropdown-btn signup" type="button" onclick="nav('signup.html')">
          Sign up
          </button>

        </div>
      </div>
    `;
  }

  // ---------- LOGGED IN ----------
  else {
    const initial = (getName() || getPhone() || "U")
      .trim()
      .charAt(0)
      .toUpperCase();

    const role = (getRole() || "").toUpperCase();
    const phone = getPhone();

    host.innerHTML = `
      ${langButton}

      <div class="menu" id="userMenu">
        <button
          class="avatar"
          id="avatarBtn"
          type="button"
          aria-label="User menu">
          ${initial}
        </button>

        <div class="dropdown" id="userDropdown" role="menu">
          <div class="muted">${role}${phone ? ` • ${phone}` : ""}</div>
          <a href="settings.html" role="menuitem">Settings</a>
          <button type="button" role="menuitem" onclick="logout()">Logout</button>
        </div>
      </div>
    `;
  }

  // ---------- Outside click close + user menu toggle (bind once) ----------
  if (!window.__agriflowHeaderBound) {
    window.__agriflowHeaderBound = true;

    document.addEventListener("click", (e) => {
      const userMenu = document.getElementById("userMenu");
      const userBtn = document.getElementById("avatarBtn");
      const langMenu = document.getElementById("langMenu");

      // Toggle user dropdown when clicking avatar button
      if (userMenu && userBtn && userBtn.contains(e.target)) {
        e.stopPropagation();
        userMenu.classList.toggle("open");
      } else {
        // Click outside user menu closes it
        userMenu?.classList.remove("open");
      }

      // ✅ Click outside language menu closes it
      if (langMenu && !langMenu.contains(e.target)) {
        langMenu.classList.remove("open");
      }
    });
  }
}

// ---------- [9] Sidebar active state (worker pages) ----------
function setWorkerSidebarActive() {
  const page = (location.pathname.split("/").pop() || "").split("?")[0];

  const map = {
    "workers.html": "nav-about",
    "worker-profile.html": "nav-profile",
    "help.html": "nav-help",
  };

  const id = map[page];
  if (id) document.getElementById(id)?.classList.add("active");

  if (page === "workers.html" && location.hash === "#jobs") {
    document.getElementById("nav-about")?.classList.remove("active");
    document.getElementById("nav-jobs")?.classList.add("active");
  }
}

// ---------- [10] Auto-run ----------
document.addEventListener("DOMContentLoaded", () => {
  ensureHomeOption();
});
