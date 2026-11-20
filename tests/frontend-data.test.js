import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import { state } from "../js/state.js";
import { loadData, loadSedes, loadSiteContent, saveAthletes, saveConfig, saveTorneos, setCurrentSede } from "../js/api.js";
import { renderTorneos, renderTorneoDetail } from "../js/views/torneos.js";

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
