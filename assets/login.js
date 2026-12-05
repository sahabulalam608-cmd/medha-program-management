/* === Medha Program Management — login gate === */
/*
 * Credentials live here. Change them in one place.
 * Set AUTH_USERS to null to disable the gate entirely (open access).
 */
const AUTH_USERS = [
  { username: "admin", password: "medha2026", name: "Medha Admin" },
  { username: "ota", password: "ota2026", name: "OTA Team" },
];
const SESSION_KEY = "mpm.session";
/* when the tab was last hidden — tells a browser restart from a normal reload */
const HIDDEN_AT_KEY = "mpm.hiddenAt";
/* when the page was last there — a browser that was off for a while signs out */
const LEFT_AT_KEY = "mpm.leftAt";
/* The site sign-in can be remembered in this browser. The vault code (2026)
   is never written anywhere — it is not stored, not cached, never asked for. */
const REMEMBER_KEY = "mpm.remember";

const Login = (() => {
  let screen, card, form, btn, userEl, passEl, errEl, eyeBtn, progressEl, rememberEl, forgetEl;

  const init = () => {
    screen = document.getElementById("loginScreen");
    card = document.getElementById("loginCard");
    form = document.getElementById("loginForm");
    btn = document.getElementById("loginBtn");
    userEl = document.getElementById("loginUser");
    passEl = document.getElementById("loginPass");
    errEl = document.getElementById("loginError");
    eyeBtn = document.getElementById("loginEye");
    progressEl = document.querySelector(".lf-progress");
    rememberEl = document.getElementById("loginRemember");
    forgetEl = document.getElementById("loginForget");

    if (!AUTH_USERS) { grantAccess(null); return; }

    /* purge old persistent sessions so a closed browser never stays logged in */
    try { localStorage.removeItem(SESSION_KEY); } catch (e) {}

    /* A closed browser - or a laptop that was switched off - must never
       leave the portal open. Chrome can bring a closed tab back with its
       sessionStorage still in place, so we look at three signals:
         - did the page unload cleanly? (no = the browser was killed / off)
         - was the page opened fresh instead of reloaded? (restored tab)
         - how long was the browser gone?
       A normal reload keeps the session. Everything else signs out. */
    try {
      const nav = (performance.getEntriesByType("navigation")[0] || {}).type || "";
      const leftCleanly = sessionStorage.getItem(HIDDEN_AT_KEY) === "1";
      const gone = Date.now() - Number(sessionStorage.getItem(LEFT_AT_KEY) || 0);
      if (readSession()) {
        const keep = leftCleanly && nav === "reload" && gone < 20000;
        if (!keep) sessionStorage.removeItem(SESSION_KEY);
      }
      sessionStorage.removeItem(HIDDEN_AT_KEY);
      sessionStorage.removeItem(LEFT_AT_KEY);
    } catch (e) {}
    /* remember that the page went away, and when it did */
    window.addEventListener("pagehide", () => {
      try {
        sessionStorage.setItem(HIDDEN_AT_KEY, "1");
        sessionStorage.setItem(LEFT_AT_KEY, String(Date.now()));
      } catch (e) {}
    });

    // already signed in? (this tab only — sessionStorage)
    if (readSession()) { grantAccess(readSession(), true); return; }

    // focus the first field once the entrance animation settles
    setTimeout(() => { if (!document.body.classList.contains("logged-in")) userEl?.focus(); }, 700);

    form?.addEventListener("submit", onSubmit);
    paintRemembered();
    forgetEl?.addEventListener("click", () => {
      writeRemembered(null);
      if (userEl) userEl.value = "";
      if (passEl) passEl.value = "";
      if (rememberEl) rememberEl.checked = true;
      if (forgetEl) forgetEl.hidden = true;
      userEl?.focus();
    });
    eyeBtn?.addEventListener("click", toggleEye);
    passEl?.addEventListener("keydown", (e) => { if (e.key === "Enter") form.requestSubmit(); });
    userEl?.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); passEl.focus(); } });
  };

  const toggleEye = () => {
    const show = passEl.type === "password";
    passEl.type = show ? "text" : "password";
    eyeBtn.setAttribute("aria-label", show ? "Hide password" : "Show password");
    eyeBtn.style.color = show ? "var(--primary)" : "";
  };

  /* ---- the remembered site sign-in (never the vault code) ---- */
  const readRemembered = () => {
    try {
      const raw = localStorage.getItem(REMEMBER_KEY);
      if (!raw) return null;
      const v = JSON.parse(raw);
      return v && v.username ? v : null;
    } catch { return null; }
  };
  const writeRemembered = (v) => {
    try {
      if (v) localStorage.setItem(REMEMBER_KEY, JSON.stringify(v));
      else localStorage.removeItem(REMEMBER_KEY);
    } catch (e) {}
  };
  const paintRemembered = () => {
    const v = readRemembered();
    if (!v) { if (forgetEl) forgetEl.hidden = true; return; }
    if (userEl && !userEl.value) userEl.value = v.username;
    if (passEl && !passEl.value) passEl.value = v.password || "";
    if (rememberEl) rememberEl.checked = true;
    if (forgetEl) forgetEl.hidden = true;
  };

  const readSession = () => {
    try {
      /* session only — browser close = logged out (no localStorage session) */
      const raw = sessionStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const username = (userEl.value || "").trim();
    const password = passEl.value || "";

    if (!username || !password) {
      showError("Please enter both user name and password.");
      return;
    }

    const match = AUTH_USERS.find(u =>
      u.username.toLowerCase() === username.toLowerCase() && u.password === password);

    if (!match) {
      showError("Incorrect user name or password. Please try again.");
      return;
    }

    // ---- animation sequence ----
    btn.classList.add("state-loading");
    btn.disabled = true;
    progressEl?.classList.add("show");
    if (progressEl) progressEl.querySelector("span").style.width = "72%";
    card.classList.remove("shake");
    errEl.classList.remove("show");

    // let the animation breathe, then confirm
    await sleep(900);

    if (progressEl) progressEl.querySelector("span").style.width = "100%";
    btn.classList.remove("state-loading");
    btn.classList.add("state-ok");
    card.classList.add("done");

    await sleep(700);

    try {
      const payload = JSON.stringify({ username: match.username, name: match.name, at: Date.now() });
      sessionStorage.setItem(SESSION_KEY, payload);
      /* do NOT write SESSION to localStorage — closing the browser must require login again */
      try { localStorage.removeItem(SESSION_KEY); } catch (e2) {}
    } catch (err) { /* storage blocked — session continues anyway */ }

    /* keep the sign-in details only when the box is ticked */
    if (rememberEl && rememberEl.checked) {
      writeRemembered({ username: match.username, password: match.password, at: Date.now() });
    } else {
      writeRemembered(null);
    }

    try { location.hash = "#overview"; } catch (e) {}
    grantAccess({ username: match.username, name: match.name });
  };

  const showError = (msg) => {
    errEl.textContent = msg;
    errEl.classList.add("show");
    card.classList.remove("shake");
    void card.offsetWidth;   // restart animation
    card.classList.add("shake");
    passEl.focus();
    passEl.select();
  };

  const grantAccess = (session, instant) => {
    document.body.classList.add("logged-in");
    if (instant) {
      screen.classList.add("hide");
      setTimeout(() => screen.classList.add("removed"), 500);
    } else {
      screen.classList.add("hide");
      setTimeout(() => screen.classList.add("removed"), 520);
    }
    window.dispatchEvent(new CustomEvent("mpm:login", { detail: session }));
  };

  const logout = () => {
    try {
      sessionStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(SESSION_KEY);
    } catch (e) {}
    /* the address bar goes back to the plain portal link — no leftover view
       hash such as #members/p2 after a sign-out */
    try {
      const clean = location.origin + location.pathname;
      history.replaceState(null, "", clean);
      if (location.hash) location.hash = "";
    } catch (e) {
      try { location.hash = ""; } catch (e2) {}
    }
    document.body.classList.remove("logged-in");
    screen.classList.remove("removed", "hide");
    card.classList.remove("done");
    btn.classList.remove("state-ok", "state-loading");
    btn.disabled = false;
    passEl.value = "";
    errEl.classList.remove("show");
    if (progressEl) { progressEl.classList.remove("show"); progressEl.querySelector("span").style.width = "0%"; }
    /* the saved sign-in details stay put — the box asked us to keep them */
    paintRemembered();
    /* the app shell listens for this so it can close the current view */
    window.dispatchEvent(new CustomEvent("mpm:logout"));
    setTimeout(() => userEl.focus(), 300);
  };

  const sleep = (ms) => new Promise(r => setTimeout(r, ms));

  return { init, logout };
})();

/* expose for the app shell (sign-out from the workspace menu) */
window.Login = Login;

/* boot: login first, then the app */
(function boot() {
  const start = () => {
    Login.init();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
