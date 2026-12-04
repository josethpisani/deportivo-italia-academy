import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import { state } from "../js/state.js";
import { loadData, loadSedes, loadSiteContent, saveAthletes, saveConfig, saveTorneos, setCurrentSede } from "../js/api.js";
import { renderTorneos, renderTorneoDetail } from "../js/views/torneos.js";
import { renderPublicHome } from "../js/views/public-home.js";
import { registrationProfile } from "../js/registration-fields.js";
import { renderAthleteList, renderAthleteDetail } from "../js/views/athletes.js";
import { renderAdmin } from "../js/views/admin.js";

beforeEach(() => {
  globalThis.window = {};
  setCurrentSede({ id: "sed_panama_viejo" });
  state.staffYear = 2026;
  state.saveError = false;
});
const response = (body, ok = true) => ({ ok, json: async () => body });

test("connection failures retain existing records and block all replacement saves", async () => {
  state.athletes = [{ id: "existing-athlete" }];
  state.torneos = [{ id: "existing-tournament" }];
  let calls = 0;
  globalThis.fetch = async () => { calls++; throw new Error("offline"); };
  await loadData();
  assert.equal(state.loaded, true);
  assert.ok(state.loadError);
  assert.deepEqual(state.athletes, [{ id: "existing-athlete" }]);
  assert.deepEqual(state.torneos, [{ id: "existing-tournament" }]);
  await saveAthletes(); await saveTorneos(); await saveConfig();
  assert.equal(calls, 1, "no seed download or unsafe save is attempted");
  assert.equal(state.saveError, true);
});

test("a successful retry restores normal loading and saving", async () => {
  globalThis.fetch = async () => response({ athletes: [{ id: "from-server" }], torneos: [], config: { U8: { matricula: 35 } } });
  await loadData();
  assert.equal(state.loadError, null);
  assert.equal(state.dataSedeId, state.currentSede.id);
  let submitted;
  globalThis.fetch = async (url, options) => { submitted = JSON.parse(options.body); return response({ success: true }); };
  await saveAthletes();
  assert.equal(state.saveError, false);
  assert.deepEqual(submitted.value, [{ id: "from-server" }]);
});

test("late responses from another branch cannot replace current data", async () => {
  let finish;
  globalThis.fetch = () => new Promise(resolve => { finish = resolve; });
  const pending = loadData();
  setCurrentSede({ id: "sed_brisas" });
  finish(response({ athletes: [{ id: "wrong-branch" }], torneos: [] }));
  await pending;
  assert.deepEqual(state.athletes, []);
  assert.equal(state.dataSedeId, null);
  assert.equal(state.loaded, false);
});

test("invalid API responses cannot replace site, branch or athlete data", async () => {
  state.sedes = [{ id: "existing" }];
  const previousContent = structuredClone(state.siteContent);
  globalThis.fetch = async () => response({ error: "server error" }, false);
  await loadSedes(); await loadSiteContent(); await loadData();
  assert.deepEqual(state.sedes, [{ id: "existing" }]);
  assert.deepEqual(state.siteContent, previousContent);
  assert.ok(state.loadError);
});

test("public forms roll over birth-year labels at midnight in Panama", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2027-01-01T04:59:59Z") });
  const verifyOptions = (ranges) => {
    const html = renderPublicHome();
    const expected = Object.entries(ranges);
    const select = html.match(/<select id="trialCategory"[^>]*>(.*?)<\/select>/)?.[1] ?? "";
    const options = [...select.matchAll(/<option value="(U\d+)">([^<]+)<\/option>/g)];
    assert.deepEqual(options.map(option => option.slice(1)), expected.map(([category, range]) => {
      const time = category === "U4" || category === "U6" ? "4:30 p. m." : "5:00 p. m.";
      return [category, `${category} (${range}) — ${time}`];
    }));
    for (const [category, range] of expected) {
      for (const year of range.split("-")) assert.equal(registrationProfile(`${year}-07-01`)?.category, category);
    }
  };

  verifyOptions({ U4: "2022-2023", U6: "2020-2021", U8: "2018-2019", U10: "2016-2017", U12: "2014-2015", U14: "2012-2013" });
  assert.deepEqual(registrationProfile("2014-01-01"), { age: 12, category: "U12" });
  t.mock.timers.tick(1000);
  verifyOptions({ U4: "2023-2024", U6: "2021-2022", U8: "2019-2020", U10: "2017-2018", U12: "2015-2016", U14: "2013-2014" });
  assert.deepEqual(registrationProfile("2014-01-01"), { age: 13, category: "U14" });
  assert.equal(registrationProfile("2014-02-30"), null);
});

test("tournament labels, scores and data attributes treat markup as text", () => {
  const marker = '<em data-audit-marker="true">U8</em>';
  state.torneos = [{ id: 't" data-injected="yes', nombre: marker, categoria: marker, fecha: "2026-11-01", juegos: [{ id: 'j" data-injected="yes', rival: marker, fecha: marker, estado: "jugado", marcadorF: marker, marcadorC: 0 }] }];
  state.athletes = [];
  state.torneoId = state.torneos[0].id;
  for (const html of [renderTorneos(), renderTorneoDetail()]) {
    assert.ok(!html.includes(marker));
    assert.ok(!html.includes('" data-injected="yes'));
    assert.ok(html.includes("&lt;em"));
  }
});

test("athletes show sports information while administration retains payments in both branches", () => {
  for (const sedeId of ["sed_panama_viejo", "sed_brisas"]) {
    setCurrentSede({ id: sedeId });
    const athlete = {
      id: "athlete", nombre: "Atleta", apellido: "Ejemplo", categoria: "U10", edad: 9,
      representante: "Representante", fechaIngreso: "2026-01-10", observaciones: "Nota de entrenamiento",
      matricula: { estado: "pagado", monto: 123, fecha: "2026-01-10" },
      asistenciaEntrenamiento: { "2026-03-02|Lunes": "presente", "2026-03-04|Miércoles": "ausente" },
      torneos: [{ torneoId: "enrolled" }, { torneoId: "previous" }],
    };
    state.athletes = [athlete];
    state.torneos = [
      { id: "enrolled", nombre: "Copa <Academia>", fecha: "2026-09-12", categoria: "U10", monto: 456 },
      { id: "previous", nombre: "Copa anterior", fecha: "2025-09-12" },
      { id: "unrelated", nombre: "Copa sin inscripción", fecha: "2026-09-12" },
    ];
    state.activeCategory = "Todos";
    state.search = "";
    state.selectedId = athlete.id;
    state.adminAuth = true;
    state.athleteReadOnly = true;

    state.athViewMode = "grid";
    const grid = renderAthleteList();
    state.athViewMode = "list";
    const list = renderAthleteList();
    for (const html of [grid, list, renderAthleteDetail()]) {
      assert.match(html, /Atleta Ejemplo/);
      assert.match(html, /50%/);
      assert.match(html, /Copa &lt;Academia&gt;/);
      assert.doesNotMatch(html, /Copa anterior|Copa sin inscripción|Matrícula|Mensualidades|\$123|\$456|data-edit-costs|data-attend=/);
    }

    state.athleteReadOnly = false;
    const adminDetail = renderAthleteDetail();
    assert.match(adminDetail, /Matrícula pagado/);
    assert.match(adminDetail, /\$123/);
    assert.match(adminDetail, /data-mensualidad=/);
    state.adminTab = "matriculas";
    assert.match(renderAdmin(), /data-matricula="athlete\|pagado"/);
  }
});
