import { createHash } from "node:crypto";

const policies = {
  staff_login: { limit: 40, seconds: 900 },
  parent_login: { limit: 40, seconds: 900 },
  parent_activate: { limit: 20, seconds: 900 },
  registration: { limit: 20, seconds: 3600 },
  trial: { limit: 30, seconds: 3600 },
};

export async function allowRequest(sql, req, res, action) {
  const policy = policies[action];
  if (!policy) throw new Error("Unknown request policy");
  // Vercel overwrites this header. Outside Vercel, trust only the connection.
  const address = process.env.VERCEL === "1"
    ? String(req.headers["x-forwarded-for"] || "unknown").split(",")[0].trim()
    : (req.socket?.remoteAddress || "local");
  const digest = createHash("sha256").update(address).digest("hex");
  const key = `rate_limit:${action}:${digest}`;
  // One atomic upsert, shared by all serverless instances; no schema migration.
  // Each address/action reuses its own row. Athlete and payment rows are untouched.
  const [row] = await sql`
    INSERT INTO app_data (key, value, updated_at)
    VALUES (${key}, jsonb_build_object('count', 1, 'reset_at', EXTRACT(EPOCH FROM NOW()) + ${policy.seconds}::int), NOW())
    ON CONFLICT (key) DO UPDATE SET value = CASE
      WHEN (app_data.value->>'reset_at')::numeric <= EXTRACT(EPOCH FROM NOW())
        THEN EXCLUDED.value
      ELSE jsonb_set(app_data.value, '{count}', to_jsonb((app_data.value->>'count')::int + 1)) END,
      updated_at = NOW()
    RETURNING value
  `;
  if (Number(row.value.count) <= policy.limit) return true;
  res.setHeader("Retry-After", String(Math.max(1, Math.ceil(Number(row.value.reset_at) - Date.now() / 1000))));
  res.status(429).json({ error: "Demasiados intentos. Espera unos minutos y vuelve a intentarlo." });
  return false;
}
