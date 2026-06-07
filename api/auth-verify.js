// =====================================================================
// NatSec Atlas — PIN auth endpoint.   POST /api/auth-verify
//
// Two modes, switched on the request body:
//
//   1. LOGIN     { pin: "123456" }
//      Verifies the PIN (scrypt) against ONE specific coach row in the
//      OsteoStrong Member Hub — Dave's row only (narrow gate). On success
//      issues an HMAC-signed, self-contained session token (30-day TTL)
//      and returns { ok:true, token, expires_at }.
//
//   2. VALIDATE  { token: "<token>" }
//      Verifies the token's HMAC + expiry. Returns { ok:true, valid:bool }.
//      Used by the client-side gate script at the top of every page.
//
// Crypto is the same pattern as the Coach + Exec dashboards (scrypt PIN
// hash, HMAC-SHA256 stateless token) but the signing secret is its OWN
// env var (NATSEC_AUTH_SECRET) and the cookie/token namespace is isolated
// (natsec_session) so it can't be confused with any OsteoStrong session.
//
// READ-ONLY against OsteoStrong infra: it does a single GET of Dave's
// coach row for the pin_hash and never writes anything.
// =====================================================================

const crypto = require("node:crypto");

// Dave's coach_id in memberhub.coaches. Hard-coded so ONLY his PIN opens
// the gate — no other coach can authenticate even with a valid PIN.
const DAVE_COACH_ID = "a30d8d45-cea5-4c62-a960-f434c73b07a1";

const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days

// ---------------------------------------------------------------------
// Secret
// ---------------------------------------------------------------------
function getSecret() {
  const s = process.env.NATSEC_AUTH_SECRET;
  if (!s || typeof s !== "string" || s.length < 16) return null;
  return s;
}

// ---------------------------------------------------------------------
// PIN verification (scrypt) — identical algorithm to memberhub seeds.
//   stored format:  scrypt$<saltHex>$<hashHex>
// ---------------------------------------------------------------------
function verifyPin(pinPlaintext, stored) {
  if (!pinPlaintext || !stored || typeof stored !== "string") return false;
  const parts = stored.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const saltHex = parts[1];
  const hashHex = parts[2];
  if (!/^[0-9a-f]+$/i.test(saltHex) || !/^[0-9a-f]+$/i.test(hashHex)) return false;
  try {
    const saltBuf = Buffer.from(saltHex, "hex");
    const keylen = hashHex.length / 2;
    const computed = crypto.scryptSync(String(pinPlaintext), saltBuf, keylen);
    return crypto.timingSafeEqual(computed, Buffer.from(hashHex, "hex"));
  } catch (e) {
    return false;
  }
}

// ---------------------------------------------------------------------
// Token issue / verify — HMAC-SHA256 over "natsec.<expiry>".
//   token:  natsec.<expiryUnixSeconds>.<hexHmac>
// ---------------------------------------------------------------------
function hmac(payload, secret) {
  return crypto.createHmac("sha256", secret).update(payload).digest("hex");
}

function timingSafeEqHex(aHex, bHex) {
  if (!aHex || !bHex || aHex.length !== bHex.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(aHex, "hex"), Buffer.from(bHex, "hex"));
  } catch (e) {
    return false;
  }
}

function issueToken() {
  const secret = getSecret();
  if (!secret) return null;
  const expiry = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const prefix = "natsec." + String(expiry);
  const mac = hmac(prefix, secret);
  return { token: prefix + "." + mac, expires_at: new Date(expiry * 1000).toISOString() };
}

function verifyToken(token) {
  const secret = getSecret();
  if (!secret) return { ok: false, error: "auth not configured" };
  if (!token || typeof token !== "string") return { ok: false, error: "missing token" };
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "natsec") return { ok: false, error: "malformed token" };
  const expiry = parseInt(parts[1], 10);
  if (!Number.isFinite(expiry)) return { ok: false, error: "bad expiry" };
  if (Math.floor(Date.now() / 1000) > expiry) return { ok: false, error: "expired" };
  const expected = hmac("natsec." + parts[1], secret);
  if (!timingSafeEqHex(parts[2], expected)) return { ok: false, error: "bad signature" };
  return { ok: true, expires_at: new Date(expiry * 1000).toISOString() };
}

// ---------------------------------------------------------------------
// Supabase read — single GET of Dave's coach row (service_role).
// ---------------------------------------------------------------------
async function fetchDavePinHash() {
  const SUPABASE_URL = process.env.SUPABASE_URL;
  const SUPABASE_KEY =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SERVICE_KEY ||
    process.env.SUPABASE_ANON_KEY;
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    return { ok: false, error: "SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not configured" };
  }
  const url =
    SUPABASE_URL.replace(/\/+$/, "") +
    "/rest/v1/coaches?id=eq." +
    encodeURIComponent(DAVE_COACH_ID) +
    "&active=eq.true&select=id,pin_hash&limit=1";
  let resp;
  try {
    resp = await fetch(url, {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: "Bearer " + SUPABASE_KEY,
        Accept: "application/json",
        "Accept-Profile": "memberhub",
      },
    });
  } catch (e) {
    return { ok: false, error: String((e && e.message) || e) };
  }
  if (!resp.ok) return { ok: false, error: "coach lookup failed: " + resp.status };
  let body = null;
  try {
    body = await resp.json();
  } catch (e) {
    return { ok: false, error: "bad coach lookup body" };
  }
  const row = Array.isArray(body) ? body[0] : null;
  if (!row || !row.pin_hash) return { ok: false, error: "no pin on file" };
  return { ok: true, pin_hash: row.pin_hash };
}

// ---------------------------------------------------------------------
// Body / CORS helpers
// ---------------------------------------------------------------------
function readJsonBody(req) {
  return new Promise((resolve) => {
    if (req.body && typeof req.body === "object") return resolve(req.body);
    if (typeof req.body === "string") {
      try { return resolve(JSON.parse(req.body)); } catch (e) { return resolve({}); }
    }
    let data = "";
    req.on("data", (c) => { data += c; });
    req.on("end", () => { try { resolve(data ? JSON.parse(data) : {}); } catch (e) { resolve({}); } });
    req.on("error", () => resolve({}));
  });
}

function json(res, status, obj) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  return res.end(JSON.stringify(obj));
}

// ---------------------------------------------------------------------
// Handler
// ---------------------------------------------------------------------
module.exports = async function handler(req, res) {
  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    return res.end();
  }
  if (req.method !== "POST") return json(res, 405, { ok: false, error: "POST only" });
  if (!getSecret()) {
    return json(res, 503, {
      ok: false,
      error: "Auth not configured. Set NATSEC_AUTH_SECRET in Vercel and redeploy.",
    });
  }

  const body = await readJsonBody(req);

  // ---- VALIDATE mode -------------------------------------------------
  if (body && body.token && !body.pin) {
    const v = verifyToken(String(body.token));
    return json(res, 200, { ok: true, valid: v.ok, expires_at: v.ok ? v.expires_at : null });
  }

  // ---- LOGIN mode ----------------------------------------------------
  const pin = body && body.pin ? String(body.pin) : "";
  if (!pin) return json(res, 400, { ok: false, error: "pin required" });
  if (!/^[0-9]{4,8}$/.test(pin)) {
    return json(res, 400, { ok: false, error: "PIN must be 4-8 digits" });
  }

  const lookup = await fetchDavePinHash();
  // Always run scrypt (against a fake hash on miss) so timing doesn't
  // leak whether the lookup succeeded.
  const FAKE_HASH = "scrypt$00000000000000000000000000000000$00";
  const stored = (lookup.ok && lookup.pin_hash) || FAKE_HASH;
  const pinOk = verifyPin(pin, stored);

  if (!lookup.ok && lookup.error && /configured|lookup failed/.test(lookup.error)) {
    // Genuine server/config error — surface as 502 so it's not mistaken
    // for a wrong PIN.
    return json(res, 502, { ok: false, error: lookup.error });
  }
  if (!lookup.ok || !pinOk) {
    return json(res, 401, { ok: false, error: "Incorrect PIN" });
  }

  const issued = issueToken();
  if (!issued) return json(res, 500, { ok: false, error: "Failed to issue token" });
  return json(res, 200, { ok: true, token: issued.token, expires_at: issued.expires_at });
};
