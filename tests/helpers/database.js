import { PGlite } from "@electric-sql/pglite";
import { createHash, scryptSync } from "node:crypto";
import { createDataHandler, createDatabaseProvider } from "../../api/data.js";

export const PV = "sed_panama_viejo";
export const BR = "sed_brisas";
export const parentPV = "11111111-1111-4111-8111-111111111111";
export const parentBR = "22222222-2222-4222-8222-222222222222";
export const testPassword = "local-test-only";
export const digest = value => createHash("sha256").update(value).digest("hex");
export const testPasswordHash = `scrypt$fixture$${scryptSync(testPassword, "fixture", 64).toString("hex")}`;

export async function testDatabase() {
  // No DATABASE_URL, Neon project or real records are read by this fixture.
  const db = await PGlite.create();
  const statements = [];
  const sql = (parts, ...values) => {
    const text = parts.reduce((result, part, index) => result + part + (index < values.length ? `$${index + 1}` : ""), "");
    statements.push({ text, values });
    return db.query(text, values).then(result => result.rows);
  };
  const provider = createDatabaseProvider(() => sql);
  await provider();
  // Existing production credential schema, reproduced only inside this fixture.
  await db.exec(`
    ALTER TABLE staff_sessions ADD COLUMN role TEXT NOT NULL DEFAULT 'admin';
    CREATE TABLE staff_credentials (username TEXT, sede_id TEXT, password_hash TEXT, PRIMARY KEY(username, sede_id));
  `);
  for (const [id, codigo, nombre] of [[PV, "PV", "Panamá Viejo"], [BR, "BR", "Brisas"]]) {
    await sql`INSERT INTO sedes (id, codigo, nombre) VALUES (${id}, ${codigo}, ${nombre})`;
  }
  const athletes = [
    { id: "ath-pv", sede_id: PV, nombre: "Atleta", apellido: "Prueba PV", categoria: "U8", edad: 7, fechaNacimiento: "2019-01-01", torneos: [{ torneoId: "tor-pv" }], matricula: { monto: 35, estado: "pagado" }, mensualidades: {}, uniformes: { monto: 40, estado: "pagado" }, evaluaciones: [], asistenciaEntrenamiento: {}, asistenciaJuegos: {} },
    { id: "ath-br", sede_id: BR, nombre: "Atleta", apellido: "Prueba BR", categoria: "U8", edad: 7, fechaNacimiento: "2019-01-01", torneos: [], matricula: { monto: 45, estado: "pendiente" }, mensualidades: {}, asistenciaEntrenamiento: {}, asistenciaJuegos: {} },
  ];
  const torneos = [{ id: "tor-pv", sede_id: PV, nombre: "Torneo de prueba", fecha: "2026-11-01", categoria: "U8", juegos: [] }];
  const gallery = [
    { id: "photo-pv", sede_id: PV, tipo: "imagen", url: "https://example.invalid/pv.webp", categoria: "General" },
    { id: "photo-br", sede_id: BR, tipo: "imagen", url: "https://example.invalid/br.webp", categoria: "General" },
  ];
  for (const [key, value] of [["athletes", athletes], ["torneos", torneos], ["siteContent", { hero: { title: "Academia de prueba" }, galeria: gallery }], ["registration_requests", []], ["config", { U8: { matricula: 35, mensualidad: 20 } }]]) {
    await sql`INSERT INTO app_data (key, value) VALUES (${key}, ${JSON.stringify(value)})`;
  }
  for (const [id, email, sede, athlete] of [[parentPV, "pv@example.invalid", PV, "ath-pv"], [parentBR, "br@example.invalid", BR, "ath-br"]]) {
    await sql`INSERT INTO parent_accounts (id, email, full_name, status, password_hash) VALUES (${id}, ${email}, ${"Representante de prueba " + sede}, 'activo', ${testPasswordHash})`;
    await sql`INSERT INTO parent_athletes (parent_id, athlete_id, sede_id) VALUES (${id}, ${athlete}, ${sede})`;
    await sql`INSERT INTO parent_sessions (token_hash, parent_id, expires_at) VALUES (${digest("parent-" + sede)}, ${id}, NOW() + INTERVAL '1 day')`;
  }
  for (const [username, sede] of [["admin", "all"], ["staff", PV], ["staff", BR]]) {
    await sql`INSERT INTO staff_credentials (username, sede_id, password_hash) VALUES (${username}, ${sede}, ${testPasswordHash})`;
  }
  for (const [role, sede] of [["admin", PV], ["admin", BR], ["staff", PV], ["staff", BR]]) {
    await sql`INSERT INTO staff_sessions (token_hash, sede_id, role, expires_at) VALUES (${digest(role + "-" + sede)}, ${sede}, ${role}, NOW() + INTERVAL '1 day')`;
  }
  const handler = createDataHandler({ getDatabase: provider });
  return { db, sql, provider, handler, statements, athletes, torneos, gallery };
}

export async function apiRequest(handler, { method = "GET", query = {}, body, cookie = "", ip = "127.0.0.1", headers = {} } = {}) {
  const req = { method, query, body, headers: { cookie, ...headers }, socket: { remoteAddress: ip } };
  const res = {
    code: 200, headers: {},
    setHeader(name, value) { this.headers[name.toLowerCase()] = value; },
    status(code) { this.code = code; return this; },
    json(body) { this.body = JSON.parse(JSON.stringify(body)); return this; },
    end(body) { this.body = body; return this; },
    send(body) { this.body = body; return this; },
  };
  await handler(req, res);
  return res;
}

export const staffCookie = (sede = PV, role = "admin") => `dia_staff_session=${role}-${sede}`;
export const parentCookie = (sede = PV) => `dia_parent_session=parent-${sede}`;
