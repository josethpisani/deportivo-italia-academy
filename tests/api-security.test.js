import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { createDataHandler, createDatabaseProvider } from "../api/data.js";
import { allowRequest } from "../lib/request-security.js";
import { renderParentGameCalendar, renderParentUpcomingGames } from "../js/portal-records.js";
import { CONTACT_EMAIL, currentSeasonYear } from "../js/constants.js";
import { sendFormReceipt } from "../lib/form-receipts.js";
import { apiRequest, testDatabase, PV, BR, parentPV, parentBR, staffCookie, parentCookie, testPassword } from "./helpers/database.js";

let fixture;
before(async () => { fixture = await testDatabase(); });
after(async () => { await fixture?.db.close(); });
const request = options => apiRequest(fixture.handler, options);
const post = (body, cookie = staffCookie()) => request({ method: "POST", body, cookie });

test("staff calendar saves games once and parents see only games from enrolled tournaments in their branch", async () => {
  const brisas = { id: "tor-br", nombre: "Copa Brisas", categoria: "U10", fecha: "2026-11-01" };
  assert.equal((await post({ key: "torneos", sede_id: BR, value: [brisas] }, staffCookie(BR))).code, 200);
  const game = { id: "game-pv", rival: "Rivales FC", fecha: "2026-12-05", hora: "15:30", cancha: "Cancha Norte", categoria: "U8", estado: "pendiente", marcadorF: 0, marcadorC: 0 };
  const pvGame = { key: "tournament_game", sede_id: PV, tournamentId: "tor-pv", game, editing: false };
  const parentPortal = sede => request({ query: { key: "portal_me" }, cookie: parentCookie(sede) });
  assert.equal((await post(pvGame, "")).code, 401);
  assert.equal((await post(pvGame, staffCookie(BR, "staff"))).code, 403);
  assert.equal((await post({ ...pvGame, tournamentId: brisas.id })).code, 404);
  assert.equal((await post({ ...pvGame, game: { ...game, hora: "25:00" } })).code, 400);
  const pvStaff = staffCookie(PV, "staff");
  const [created, secondGame] = await Promise.all([
    post(pvGame, pvStaff),
    post({ ...pvGame, game: { ...game, id: "game-pv-later", hora: "17:30", rival: "Visitantes FC" } }, pvStaff)
  ]);
  assert.equal(created.code, 200, JSON.stringify(created.body));
  assert.equal(secondGame.code, 200);
  const retry = await post(pvGame, pvStaff);
  assert.equal(retry.body.games.length, 2);

  const brGame = { ...pvGame, sede_id: BR, tournamentId: brisas.id,
    game: { ...game, id: "game-br", rival: "Brisas Rival", cancha: "Cancha Sur", categoria: "U10" } };
  assert.equal((await post(brGame, staffCookie(BR, "staff"))).code, 200);
  assert.deepEqual((await parentPortal(BR)).body.torneos, []);
  const brAthlete = { ...fixture.athletes[1], torneos: [{ torneoId: brisas.id }, { torneoId: "tor-pv" }] };
  assert.equal((await post({ key: "athletes", sede_id: BR, value: [brAthlete] }, staffCookie(BR))).code, 200);

  const edited = await post({ ...pvGame, editing: true, game: { ...game, cancha: "Cancha Central" } }, pvStaff);
  assert.equal(edited.code, 200);
  assert.equal(edited.body.games.find(item => item.id === game.id).cancha, "Cancha Central");
  const pv = (await parentPortal(PV)).body;
  const br = (await parentPortal(BR)).body;
  assert.deepEqual(pv.torneos.map(t => t.id), ["tor-pv"]);
  assert.deepEqual(br.torneos.map(t => t.id), [brisas.id]);
  const pvHtml = renderParentGameCalendar(pv.athletes[0], pv.torneos);
  assert.match(pvHtml, /Rivales FC[\s\S]*15:30[\s\S]*U8[\s\S]*Cancha Central[\s\S]*Visitantes FC/);
  const brHtml = renderParentGameCalendar(br.athletes[0], br.torneos);
  assert.match(brHtml, /Brisas Rival[\s\S]*15:30[\s\S]*U10[\s\S]*Cancha Sur/);
  const now = new Date("2026-12-06T02:00:00Z");
  const upcoming = renderParentUpcomingGames(pv.athletes[0], [
    ...br.torneos,
    { ...pv.torneos[0], juegos: [
      ...pv.torneos[0].juegos,
      { ...game, id: "already-played", rival: "Partido jugado", estado: "jugado" },
      { ...game, id: "old-date", rival: "Fecha anterior", fecha: "2026-12-04" }
    ] }
  ], now);
  assert.match(upcoming, /Próximos partidos[\s\S]*Rivales FC[\s\S]*Torneo de prueba[\s\S]*Cancha Central[\s\S]*Visitantes FC/);
  assert.doesNotMatch(upcoming, /Brisas Rival|Partido jugado|Fecha anterior/);
  assert.match(renderParentUpcomingGames(pv.athletes[0], pv.torneos, new Date("2026-12-06T06:00:00Z")), /no tiene partidos próximos/);
});

test("tournament invitations are category-scoped and visible to the invited athlete's representative", async () => {
  const guestQuery = { key: "tournament_guests", tournamentId: "tor-pv", athleteSedeId: BR };
  const list = cookie => request({ query: guestQuery, cookie });
  const enroll = (athleteId, enrolled) => request({
    method: "POST", query: guestQuery, cookie: staffCookie(), body: { athleteId, enrolled }
  });
  assert.equal((await list(staffCookie(PV, "staff"))).code, 403);
  assert.equal((await list(staffCookie(BR))).code, 404);
  const candidates = await list(staffCookie());
  assert.deepEqual(candidates.body.candidates, [
    { id: "ath-br", nombre: "Atleta", apellido: "Prueba BR", categoria: "U8", enrolled: false }
  ]);
  assert.equal((await enroll("ath-pv", true)).code, 400);
  assert.equal((await enroll("ath-br", true)).code, 200);
  assert.equal((await enroll("ath-br", true)).code, 200);
  const portal = () => request({ query: { key: "portal_me" }, cookie: parentCookie(BR) });
  const { athletes, torneos } = (await portal()).body;
  assert.equal(athletes[0].sede_id, BR);
  assert.equal(athletes[0].torneos.filter(item => item.invitado).length, 1);
  const calendar = renderParentGameCalendar(athletes[0], torneos);
  assert.match(calendar, /Torneo de prueba[\s\S]*Rivales FC/);
  assert.match(renderParentUpcomingGames(athletes[0], torneos, new Date("2026-12-05T12:00:00Z")), /Rivales FC[\s\S]*Torneo de prueba/);
  assert.match(calendar, /data-parent-tournament="1" hidden/);
  assert.equal((await enroll("ath-br", false)).code, 200);
  assert.ok((await portal()).body.torneos.every(tournament => tournament.sede_id === BR));

  const brRoster = (await request({ query: { key: "athletes", sede_id: BR }, cookie: staffCookie(BR) })).body;
  const updateRoster = value => post({ key: "athletes", sede_id: BR, value }, staffCookie(BR));
  const younger = { ...brRoster[0], id: "ath-br-u6", categoria: "U6", torneos: [] };
  const older = { ...brRoster[0], id: "ath-br-u14", categoria: "U14", torneos: [] };
  const byCategory = { ...guestQuery, category: "U6" };
  const enrollInCategory = (athleteId, category) => request({
    method: "POST", query: { ...guestQuery, category }, cookie: staffCookie(), body: { athleteId, enrolled: true }
  });
  assert.equal((await updateRoster([...brRoster, younger, older])).code, 200);
  try {
    assert.deepEqual((await list(staffCookie())).body.candidates.map(a => a.id), ["ath-br"]);
    assert.deepEqual((await request({ query: byCategory, cookie: staffCookie() })).body.candidates.map(a => a.id), [younger.id]);
    assert.equal((await enroll(younger.id, true)).code, 400);
    assert.equal((await enrollInCategory(older.id, "U14")).code, 400);
    assert.equal((await enrollInCategory(younger.id, "U6")).code, 200);
    assert.equal((await enroll(younger.id, false)).code, 200);
  } finally {
    assert.equal((await updateRoster(brRoster)).code, 200);
  }
});

test("the API connects once per instance and serves a first request without schema writes", async () => {
  const before = fixture.statements.length;
  const freshProvider = createDatabaseProvider(() => fixture.sql);
  const connections = await Promise.all([freshProvider(), freshProvider(), freshProvider()]);
  assert.equal(connections[0], connections[1]);
  assert.equal(fixture.statements.length, before);
  const freshHandler = createDataHandler({ getDatabase: freshProvider });
  const response = await apiRequest(freshHandler, { query: { key: "sedes" } });
  assert.equal(response.code, 200);
  const statements = fixture.statements.slice(before);
  assert.equal(statements.length, 1);
  assert.match(statements[0].text, /^\s*SELECT\b/i);
  let tries = 0;
  const provider = createDatabaseProvider(() => { if (++tries === 1) throw Error("test connection failure"); return fixture.sql; });
  await assert.rejects(provider());
  await provider();
  assert.equal(tries, 2);
});

test("anonymous and cross-branch requests cannot read athletes, documents or administrative data", async () => {
  for (const key of [undefined, "athletes", "torneos", "config", "registration_requests", "parent_admin", "registration_document", "admin_report"]) {
    assert.ok([401, 403].includes((await request({ query: { key } })).code), key);
  }
  const own = await request({ query: { key: "athletes", sede_id: PV }, cookie: staffCookie() });
  assert.deepEqual(own.body.map(a => a.id), ["ath-pv"]);
  assert.equal((await request({ query: { key: "athletes", sede_id: BR }, cookie: staffCookie() })).code, 403);
  for (const key of ["rate_limit:private", "parent_scope:private", "gallery_video:private"]) {
    assert.equal((await request({ query: { key }, cookie: staffCookie() })).code, 404);
  }
});

test("public site queries omit gallery inside SQL and parents see only their own branch", async () => {
  const before = fixture.statements.length;
  const home = await request({ query: { key: "siteContent" } });
  assert.equal(home.code, 200);
  assert.equal(home.body.galeria, undefined);
  assert.ok(fixture.statements.slice(before).some(s => s.text.includes("value - 'galeria'")));
  const admin = await request({ query: { key: "siteContent" }, cookie: staffCookie() });
  assert.deepEqual(admin.body.galeria.map(item => item.id), ["photo-pv"]);
  const parent = await request({ query: { key: "portal_gallery", sede_id: PV }, cookie: parentCookie() });
  assert.equal(parent.code, 200);
  assert.deepEqual(parent.body.map(item => item.url), ["https://example.invalid/pv.webp"]);
  assert.equal((await request({ query: { key: "portal_gallery", sede_id: BR }, cookie: parentCookie() })).code, 403);
});

test("parent account administration stays within the signed-in branch", async () => {
  const list = await request({ query: { key: "parent_admin" }, cookie: staffCookie() });
  assert.deepEqual(list.body.map(p => p.id), [parentPV]);
  assert.ok(list.body.every(p => p.links.every(l => l.sede_id === PV)));
  assert.equal((await post({ key: "parent_admin", action: "status", id: parentBR, status: "desactivado" })).code, 404);
  assert.equal((await post({ key: "parent_admin", action: "link", id: parentPV, athlete_id: "ath-br", sede_id: BR })).code, 403);
  assert.equal((await post({ key: "parent_admin", action: "link", id: parentPV, athlete_id: "ath-br", sede_id: PV })).code, 404);
  const [other] = await fixture.sql`SELECT status FROM parent_accounts WHERE id = ${parentBR}`;
  assert.equal(other.status, "activo");
});

test("new unlinked parent accounts stay visible only in their creator branch", async () => {
  const created = await post({ key: "parent_admin", action: "create", email: "new@example.invalid", full_name: "Nuevo representante" });
  assert.equal(created.code, 201);
  const id = created.body.account.id;
  const pv = await request({ query: { key: "parent_admin" }, cookie: staffCookie() });
  const br = await request({ query: { key: "parent_admin" }, cookie: staffCookie(BR) });
  assert.ok(pv.body.some(p => p.id === id));
  assert.ok(!br.body.some(p => p.id === id));
  assert.equal((await post({ key: "parent_admin", action: "link", id, athlete_id: "ath-pv", sede_id: PV })).code, 200);
  assert.equal((await post({ key: "parent_admin", action: "unlink", id, athlete_id: "ath-pv", sede_id: PV })).code, 200);
  assert.ok((await request({ query: { key: "parent_admin" }, cookie: staffCookie() })).body.some(p => p.id === id));
});

test("admin and standard staff login retain roles and logout ends the session", async () => {
  for (const sede of [PV, BR]) for (const email of ["admin", "staff"]) {
    const login = await post({ key: "staff_auth", action: "login", email, password: testPassword, sede_id: sede }, "");
    assert.equal(login.code, 200);
    assert.equal(login.body.role, email);
    const cookie = login.headers["set-cookie"].split(";")[0];
    assert.match(login.headers["set-cookie"], /HttpOnly; Secure; SameSite=Lax/);
    assert.equal((await post({ key: "staff_auth", action: "login", email, password: testPassword, sede_id: sede === PV ? BR : PV }, cookie)).code, 409);
    assert.equal((await post({ key: "staff_auth", action: "logout" }, cookie)).code, 200);
    assert.equal((await request({ cookie, query: { key: "staff_session" } })).code, 401);
  }
});

test("password type validation and malformed cookies do not cause internal errors", async () => {
  const bad = await post({ key: "portal", action: "login", email: "pv@example.invalid", password: { value: "invalid" } }, "");
  assert.equal(bad.code, 400);
  const cookie = await request({ cookie: "dia_staff_session=%zz", query: { key: "athletes" } });
  assert.equal(cookie.code, 401);
});

test("concurrent rate limits are shared by instances and reset without touching athlete data", async () => {
  const before = (await fixture.sql`SELECT value FROM app_data WHERE key = 'athletes'`)[0].value;
  const responses = await Promise.all(Array.from({ length: 45 }, () => apiRequest(createDataHandler({ getDatabase: async () => fixture.sql }), {
    method: "POST", ip: "192.0.2.44", body: { key: "staff_auth", action: "login", email: "invalid" },
  })));
  assert.equal(responses.filter(r => r.code === 401).length, 40);
  assert.equal(responses.filter(r => r.code === 429).length, 5);
  assert.ok(responses.filter(r => r.code === 429).every(r => Number(r.headers["retry-after"]) > 0));
  await fixture.sql`UPDATE app_data SET value = jsonb_set(value, '{reset_at}', '0'::jsonb) WHERE key LIKE 'rate_limit:%'`;
  assert.equal((await apiRequest(fixture.handler, { method: "POST", ip: "192.0.2.44", body: { key: "staff_auth", action: "login", email: "invalid" } })).code, 401);
  assert.deepEqual((await fixture.sql`SELECT value FROM app_data WHERE key = 'athletes'`)[0].value, before);
});

test("standard staff may update attendance but cannot change payments or accounts", async () => {
  const athlete = structuredClone(fixture.athletes[0]);
  athlete.matricula.monto = 999;
  athlete.asistenciaEntrenamiento["2026-11-18"] = "presente";
  const saved = await post({ key: "athletes", sede_id: PV, value: [athlete] }, staffCookie(PV, "staff"));
  assert.equal(saved.code, 200);
  const rows = await request({ query: { key: "athletes" }, cookie: staffCookie() });
  assert.equal(rows.body[0].matricula.monto, 35);
  assert.equal(rows.body[0].asistenciaEntrenamiento["2026-11-18"], "presente");
  assert.equal((await post({ key: "parent_admin", action: "status", id: parentPV, status: "desactivado" }, staffCookie(PV, "staff"))).code, 403);
});

test("saving payment changes preserves the other branch and remains visible to the correct parent", async () => {
  const originalBR = (await request({ query: { key: "athletes" }, cookie: staffCookie(BR) })).body;
  const pv = (await request({ query: { key: "athletes" }, cookie: staffCookie() })).body;
  pv[0].uniformes = { monto: 28, estado: "pagado", fecha: "2026-11-20" };
  assert.equal((await post({ key: "athletes", sede_id: PV, value: pv })).code, 200);
  assert.deepEqual((await request({ query: { key: "athletes" }, cookie: staffCookie(BR) })).body, originalBR);
  const portal = await request({ query: { key: "portal_me" }, cookie: parentCookie() });
  assert.equal(portal.body.athletes[0].uniformes.monto, 28);
  assert.ok(portal.body.athletes.every(a => a.sede_id === PV));
});

test("gallery uploads appear in the same branch's parent portal", async () => {
  const result = await post({ key: "gallery", image: { tipo: "imagen", url: "data:image/png;base64,iVBORw0KGgoAAA==", categoria: "General", descripcion: "Foto de prueba" } });
  assert.equal(result.code, 201);
  const id = result.body.gallery[0].id;
  const pv = await request({ query: { key: "portal_gallery", sede_id: PV }, cookie: parentCookie() });
  const br = await request({ query: { key: "portal_gallery", sede_id: BR }, cookie: parentCookie(BR) });
  assert.ok(pv.body.some(item => item.descripcion === "Foto de prueba"));
  assert.ok(!br.body.some(item => item.descripcion === "Foto de prueba"));
  const image = pv.body.find(item => item.descripcion === "Foto de prueba");
  assert.ok(image.url.startsWith("/api/data?key=gallery_image"));
  const query = Object.fromEntries(new URL(image.url, "http://localhost").searchParams);
  const downloaded = await request({ query, cookie: parentCookie() });
  assert.equal(downloaded.code, 200);
  assert.deepEqual(downloaded.body, Buffer.from("iVBORw0KGgoAAA==", "base64"));
  assert.equal((await request({ query, cookie: parentCookie(BR) })).code, 403);
  assert.equal((await request({ query })).code, 403);
  assert.equal((await request({ method: "HEAD", query, cookie: parentCookie() })).headers["content-length"], downloaded.body.length);
  assert.equal((await post({ key: "gallery", action: "delete", id })).code, 200);
});

function registrationUpload(value, size = 64) {
  const file = Buffer.alloc(size, 32);
  file.write("%PDF-1.7 test fixture");
  const header = Buffer.from(JSON.stringify({ value, athleteSize: size, representativeSize: size }));
  const length = Buffer.alloc(4); length.writeUInt32BE(header.length);
  return { body: Buffer.concat([length, header, file, file]), file };
}

test("trial receipt attempts delivery after saving and SMTP failure preserves the request", async () => {
  let receipt;
  const handler = createDataHandler({ getDatabase: fixture.provider, sendReceipt: async value => {
    receipt = value;
    throw Error("SMTP unavailable");
  } });
  const value = {
    representative_name: "Representante Prueba", athlete_name: "Atleta Prueba Correo",
    athlete_age: 14, category: "U14", email: " parent+trial@example.invalid ", phone: "60000000",
    sede_id: PV, test_date: "2026-12-07", test_time: "17:00"
  };
  const submit = fields => apiRequest(handler, { method: "POST", body: { key: "trial_requests", value: fields }, ip: "127.0.0.5" });
  assert.equal((await submit({ ...value, email: "one@example.com,two@example.com" })).code, 400);
  assert.equal((await submit({ ...value, athlete_age: 15 })).code, 400);
  assert.equal(receipt, undefined);
  const result = await submit(value);
  assert.equal(result.code, 201);
  assert.equal(result.body.email_sent, false);
  assert.equal(receipt.email, value.email.trim());
  assert.equal(receipt.date, value.test_date);
  assert.equal(receipt.time, value.test_time);
  assert.equal(receipt.reference, result.body.registration_code);
  assert.match(result.body.registration_code, /^\d{4}-0000000001$/);
  const saved = await fixture.sql`SELECT id, email, category, athlete_age FROM trial_requests WHERE registration_code = ${receipt.reference}`;
  assert.equal(saved[0].email, receipt.email);
  assert.equal(saved[0].category, "U14");
  assert.equal(saved[0].athlete_age, 14);
  const edited = await request({ method: "PUT", cookie: staffCookie(), body: {
    key: "trial_requests", itemId: saved[0].id, sede_id: PV, updates: { category: "U14", athlete_age: 13 }
  } });
  assert.equal(edited.code, 200);
  receipt = undefined;
  assert.equal((await submit(value)).code, 409);
  assert.equal(receipt, undefined);

  const simultaneous = await Promise.all([
    submit({ ...value, athlete_name: "Segunda prueba" }),
    submit({ ...value, athlete_name: "Tercera prueba" })
  ]);
  const year = result.body.registration_code.slice(0, 4);
  assert.deepEqual(simultaneous.map(entry => entry.code), [201, 201]);
  assert.deepEqual(simultaneous.map(entry => entry.body.registration_code).sort(), [
    `${year}-0000000002`, `${year}-0000000003`
  ]);
});

test("news returns a cacheable WebP cover separately and retains it when editing text", async () => {
  const key = "academy_news";
  const { default: sharp } = await import("sharp");
  const pixels = await sharp({ create: { width: 2, height: 2, channels: 3, background: "#184482" } }).png().toBuffer();
  const png = `data:image/png;base64,${pixels.toString("base64")}`;
  const saved = await request({ method: "POST", query: { key }, body: { action: "save", title: "Noticia de prueba", image: png }, cookie: staffCookie() });
  assert.equal(saved.code, 200, JSON.stringify(saved.body));
  const news = async () => (await request({ query: { key } })).body;
  const item = (await news()).find(entry => entry.title === "Noticia de prueba");
  const url = new URL(item.image, "http://localhost");
  assert.equal(url.pathname, "/api/data");
  assert.equal(url.searchParams.get("key"), "academy_news_image");
  const query = Object.fromEntries(url.searchParams);
  const cover = await request({ query });
  assert.equal(cover.code, 200);
  assert.equal(cover.headers["content-type"], "image/webp");
  assert.equal(cover.body.toString("ascii", 8, 12), "WEBP");
  assert.match(cover.headers["cache-control"], /immutable/);
  const edited = await request({ method: "POST", query: { key }, body: { action: "save", id: item.id, title: "Noticia editada" }, cookie: staffCookie() });
  assert.equal(edited.code, 200);
  assert.equal((await news()).find(entry => entry.id === item.id).image, item.image);
});

test("registration attachments, acceptance, first activation and document downloads work together", async () => {
  const value = { sede_id: PV, athlete_document: "TEST-000", gender: "Masculino", birth_date: `${currentSeasonYear() - 12}-01-01`, address: "Dirección de prueba", school: "Colegio de prueba", shirt_size: "8", shorts_size: "8", athlete_name: "Niño Prueba", representative_name: "Representante Prueba", phone: "60000000", email: "registration@example.invalid", athlete_age: 5, category: "U4" };
  const { body, file } = registrationUpload(value);
  let receipt;
  const handler = createDataHandler({ getDatabase: fixture.provider, sendReceipt: async value => {
    receipt = value;
    return true;
  } });
  const submitted = await apiRequest(handler, { method: "POST", query: { key: "registration_upload" }, body });
  assert.equal(submitted.code, 201);
  const id = submitted.body.id;
  assert.equal(submitted.body.email_sent, true);
  assert.deepEqual(receipt, {
    kind: "registration", email: value.email, athlete: value.athlete_name,
    branch: (await fixture.sql`SELECT nombre FROM sedes WHERE id = ${PV}`)[0].nombre,
    category: "U12", reference: id
  });
  const acceptance = { key: "registration_admin", action: "accept", request_id: id };
  assert.equal((await post({ ...acceptance, category: "U4" })).code, 400);
  const accepted = await apiRequest(handler, {
    method: "POST", body: { ...acceptance, category: "U14" }, cookie: staffCookie()
  });
  assert.equal(accepted.code, 200);
  assert.equal(accepted.body.email_sent, true);
  assert.equal(accepted.body.parent_status, "activo");
  assert.equal(receipt.kind, "registration_accepted");
  assert.equal(receipt.email, value.email);
  assert.equal(receipt.category, "U14");
  const portal = new URL(receipt.portalUrl);
  assert.equal(portal.pathname, "/portal-padres");
  const activationCode = new URLSearchParams(portal.hash.slice(1)).get("primer_acceso");
  assert.match(activationCode, /^[a-f0-9]{64}$/);
  assert.equal((await post({ key: "registration_admin", action: "accept", request_id: id })).code, 409);
  const list = (await request({ query: { key: "parent_admin" }, cookie: staffCookie() })).body;
  const parent = list.find(p => p.email === value.email);
  assert.equal(parent.links.length, 1);
  const credentials = { key: "portal", action: "activate", email: value.email, activation_code: activationCode, password: testPassword };
  assert.equal((await post(credentials, "")).code, 200);
  assert.equal((await post(credentials, "")).code, 401);
  const login = await post({ key: "portal", action: "login", email: value.email, password: testPassword }, "");
  assert.equal(login.code, 200);
  assert.equal(login.body.athletes.length, 1);
  assert.equal(login.body.athletes[0].nombre, "Niño");
  assert.equal(login.body.athletes[0].categoria, "U14");
  assert.equal(login.body.athletes[0].edad, 12);
  for (const kind of ["atleta", "representante"]) {
    const query = { key: "registration_document", id, kind };
    const document = await request({ query, cookie: staffCookie() });
    assert.equal(document.code, 200);
    assert.deepEqual(document.body, file);
    assert.match(document.headers["content-disposition"], /attachment;/);
    assert.match(document.headers["cache-control"], /no-store/);
    for (const cookie of ["", staffCookie(PV, "staff"), parentCookie(PV)]) {
      assert.equal((await request({ query, cookie })).code, 403);
    }
    assert.equal((await request({ query: { ...query, sede_id: PV }, cookie: staffCookie(BR) })).code, 404);
  }
  assert.equal((await request({ method: "POST", query: { key: "registration_upload" }, body: registrationUpload(value, 2_000_001).body })).code, 400);
});

test("form receipts send blind copies while first access goes only to the representative", async () => {
  const previous = process.env.FORM_SMTP_APP_PASSWORD;
  process.env.FORM_SMTP_APP_PASSWORD = "test-only";
  try {
    const results = [];
    const transport = () => ({
      sendMail: async message => {
        results.push(message);
        return { accepted: [message.to.address, ...(message.bcc || [])] };
      }
    });
    const data = { email: "parent@example.invalid", athlete: "Atleta de prueba", category: "U12", branch: "Brisas", reference: "PRUEBA" };
    assert.equal(await sendFormReceipt({ ...data, kind: "trial", date: "2026-12-07", time: "17:00" }, transport), true);
    assert.equal(await sendFormReceipt({ ...data, kind: "registration" }, transport), true);
    const portalUrl = "https://deportivo-italia-academy.vercel.app/portal-padres#primer_acceso=prueba";
    assert.equal(await sendFormReceipt({ ...data, kind: "registration_accepted", firstAccess: true, portalUrl }, transport), true);
    for (const message of results.slice(0, 2)) {
      assert.equal(message.to.address, data.email);
      assert.deepEqual(message.bcc, [CONTACT_EMAIL, "deportivoitaliaacademypty@gmail.com"]);
    }
    assert.equal(results[2].to.address, data.email);
    assert.equal(results[2].bcc, undefined);
    assert.ok(results[2].text.includes(portalUrl));
    assert.ok(results[2].html.includes(portalUrl));
    assert.equal(await sendFormReceipt({ ...data, kind: "registration", email: CONTACT_EMAIL }, transport), true);
    assert.deepEqual(results[3].bcc, ["deportivoitaliaacademypty@gmail.com"]);
  } finally {
    if (previous === undefined) delete process.env.FORM_SMTP_APP_PASSWORD;
    else process.env.FORM_SMTP_APP_PASSWORD = previous;
  }
});

test("signed-in administrators can download only the synthetic identity documents from their branch", async () => {
  const documents = [
    { id: "INS-001122334455", own: PV, other: BR },
    { id: "INS-AABBCCDDEEFF", own: BR, other: PV },
  ];
  const sessions = new Map();
  for (const { own } of documents) {
    const login = await post({ key: "staff_auth", action: "login", sede_id: own, email: "admin", password: testPassword }, "");
    assert.equal(login.code, 200);
    sessions.set(own, login.headers["set-cookie"].split(";")[0]);
  }
  for (const { id, own, other } of documents) {
    for (const kind of ["atleta", "representante"]) {
      const content = Buffer.from(`%PDF-1.4\nDocumento ficticio ${own} ${kind}`);
      await fixture.sql`INSERT INTO registration_documents (request_id, sede_id, kind, mime, content)
        VALUES (${id}, ${own}, ${kind}, 'application/pdf', decode(${content.toString("base64")}, 'base64'))`;
      const query = { key: "registration_document", id, kind };
      const allowed = await request({ query, cookie: sessions.get(own) });
      assert.equal(allowed.code, 200);
      assert.deepEqual(allowed.body, content);
      assert.deepEqual(allowed.headers["cache-control"].split(",").map(value => value.trim()).sort(), ["no-store", "private"]);
      const denied = await request({ query: { ...query, sede_id: own }, cookie: sessions.get(other) });
      assert.equal(denied.code, 404);
    }
  }
});

test("PDF and Excel reports retain valid formats and branch-scoped content", async () => {
  for (const format of ["pdf", "xlsx"]) {
    const result = await request({ query: { key: "admin_report", report: "uniformes", year: "2026", category: "Todos", format }, cookie: staffCookie() });
    assert.equal(result.code, 200);
    assert.ok(Buffer.isBuffer(result.body));
    assert.equal(result.body.subarray(0, format === "pdf" ? 5 : 2).toString(), format === "pdf" ? "%PDF-" : "PK");
  }
});

test("unexpected errors return a generic message instead of SQL details", async () => {
  const broken = createDataHandler({ getDatabase: async () => { throw Error("private database and SQL details"); } });
  const result = await apiRequest(broken);
  assert.equal(result.code, 500);
  assert.ok(!JSON.stringify(result.body).includes("SQL"));
});
