import { state } from "./state.js";


const API = "/api/data";
const HEADERS = {"Content-Type":"application/json"};
let dataLoadVersion = 0;

export function setRenderCallbacks(renderFn, saveStatusFn){
  window.__render = renderFn;
  window.__renderStatus = saveStatusFn;
}

function getSedeId() {
  return state.currentSede?.id || null;
}

async function fetchWithSede(endpoint, options = {}) {
  const sedeId = getSedeId();
  const url = sedeId ? `${API}?sede_id=${encodeURIComponent(sedeId)}` : API;
  return fetch(url, { ...options, headers: HEADERS });
}

export async function loadSedes() {
  state.sedesLoading = true;
  try {
    const res = await fetch(`${API}?key=sedes`);
    const sedes = await res.json();
    if (!res.ok || !Array.isArray(sedes)) throw new Error("Invalid branch response");
    state.sedes = sedes;
    
  } catch (e) {
    console.warn("Could not load sedes:", e);
  } finally {
    state.sedesLoading = false;
  }
}

export async function loadData(){
  const version = ++dataLoadVersion;
  const sedeId = getSedeId();
  state.loaded = false;
  state.loadError = null;
  state.dataSedeId = null;
  try {
    if (!sedeId) throw new Error("Selecciona una sede para cargar sus datos.");
    const res = await fetchWithSede(API);
    const d = await res.json();

    if (!res.ok || !d || typeof d !== "object" || Array.isArray(d) || d.error ||
        (d.athletes !== undefined && !Array.isArray(d.athletes)) ||
        (d.torneos !== undefined && !Array.isArray(d.torneos))) {
      throw new Error("No se pudieron cargar los datos de la sede.");
    }
    if (version !== dataLoadVersion || sedeId !== getSedeId()) return;
    state.athletes = Array.isArray(d.athletes) ? d.athletes : [];
    state.torneos = Array.isArray(d.torneos) ? d.torneos : [];
    if(d.config && Object.keys(d.config).length){ state.config = d.config; }
    state.dataSedeId = sedeId;
  }catch(e){
    console.warn("No se pudieron cargar los datos de la sede.");
    if (version === dataLoadVersion && sedeId === getSedeId()) {
      state.loadError = "No se pudieron cargar los datos. Reintenta para continuar con seguridad.";
    }
  }finally{
    if (version === dataLoadVersion && sedeId === getSedeId()) {
      state.loaded = true;
      if(window.__render) window.__render();
    }
  }
}

function requireLoadedSede() {
  const sedeId = getSedeId();
  if (!sedeId || state.loadError || state.dataSedeId !== sedeId) {
    throw new Error("Los datos de la sede deben cargarse antes de guardar.");
  }
  return sedeId;
}

export async function saveAthletes(){
  try{
    const sedeId = requireLoadedSede();
    
    const res = await fetch(`${API}?sede_id=${sedeId}`,{
      method:"POST",
      headers:HEADERS,
      body:JSON.stringify({key:"athletes", value:state.athletes, sede_id: sedeId})
    });
    const d = await res.json();
    state.saveError = !res.ok || !d.success;
  }catch(e){ state.saveError = true; }
  if(window.__renderStatus) window.__renderStatus();
}

export async function saveTorneos(){
  try{
    const sedeId = requireLoadedSede();
    
    const res = await fetch(`${API}?sede_id=${sedeId}`,{
      method:"POST",
      headers:HEADERS,
      body:JSON.stringify({key:"torneos", value:state.torneos, sede_id: sedeId})
    });
    const d = await res.json();
    state.saveError = !res.ok || !d.success;
  }catch(e){ state.saveError = true; }
  if(window.__renderStatus) window.__renderStatus();
}

export async function saveTournamentGame(tournamentId, game, editing) {
  const sedeId = requireLoadedSede();
  const response = await fetch(API, {
    method: "POST",
    headers: HEADERS,
    body: JSON.stringify({ key: "tournament_game", tournamentId, sede_id: sedeId, game, editing })
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "No se pudo guardar el juego.");
  if (getSedeId() === sedeId && state.dataSedeId === sedeId) {
    const tournament = state.torneos.find(item => item.id === tournamentId);
    if (tournament) tournament.juegos = result.games;
  }
}

export async function saveConfig(){
  try{
    const sedeId = requireLoadedSede();
    const res = await fetch(`${API}?sede_id=${encodeURIComponent(sedeId)}`,{
      method:"POST",
      headers:HEADERS,
      body:JSON.stringify({key:"config", value:state.config, sede_id:sedeId})
    });
    const d = await res.json();
    state.saveError = !res.ok || !d.success;
  }catch(e){ state.saveError = true; }
  if(window.__renderStatus) window.__renderStatus();
}

export async function saveSede(sedeData) {
  try {
    const res = await fetch(API, {
      method: "POST",
      headers: HEADERS,
      body: JSON.stringify({ key: "sedes", value: sedeData })
    });
    const d = await res.json();
    return d.success;
  } catch (e) {
    return false;
  }
}

export async function updateSede(sedeId, updates) {
  try {
    const res = await fetch(API, {
      method: "PUT",
      headers: HEADERS,
      body: JSON.stringify({ key: "sede", itemId: sedeId, updates })
    });
    const d = await res.json();
    return d.success;
  } catch (e) {
    return false;
  }
}

export async function loadSiteContent() {
  try {
    const res = await fetch(`${API}?key=siteContent`);
    const content = await res.json();
    if (!res.ok || (content !== null && (typeof content !== "object" || Array.isArray(content) || content.error))) {
      throw new Error("Invalid site content response");
    }
    if (content) state.siteContent = { ...state.siteContent, ...content };
  } catch (e) {
    console.warn("Could not load site content");
  }
}

export async function saveSiteContent(content) {
  try {
    const res = await fetch(API, {
      method: "POST",
      headers: HEADERS,
      body: JSON.stringify({ key: "siteContent", value: content })
    });
    const d = await res.json();
    return d.success;
  } catch (e) {
    return false;
  }
}

export async function addGalleryImage(image) {
  const res = await fetch(API, {
    method: "POST",
    headers: HEADERS,
    body: JSON.stringify({ key: "gallery", image })
  });
  const result = await res.json();
  if (!res.ok) throw new Error(result.error || "No se pudo guardar la foto.");
  state.siteContent.galeria = result.gallery;
}

export async function deleteGalleryItem(item) {
  const res = await fetch(API, {
    method: "POST",
    headers: HEADERS,
    body: JSON.stringify({ key: "gallery", action: "delete", id: item.id, url: item.id ? undefined : item.url })
  });
  const result = await res.json();
  if (!res.ok) throw new Error(result.error || "No se pudo eliminar el archivo.");
  state.siteContent.galeria = result.gallery;
}

export function setCurrentSede(sede) {
  ++dataLoadVersion;
  state.currentSede = sede;
  state.loaded = false;
  state.loadError = null;
  state.dataSedeId = null;
  // Reset data when switching branches
  state.athletes = [];
  state.torneos = [];
  state.adminAuth = false;
  state.view = "home";
  state.selectedId = null;
  state.statsAthleteId = null;
  state.evalAthleteId = null;
  state.torneoId = null;
}

export async function createTrialRequest(data) {
  try {
    const res = await fetch(API, {
      method: "POST",
      headers: HEADERS,
      body: JSON.stringify({ key: "trial_requests", value: data })
    });
    return await res.json();
  } catch (e) {
    return { success: false, error: e.message };
  }
}

export async function getTrialRequests(filters = {}) {
  try {
    const params = new URLSearchParams();
    params.set('key', 'trial_requests');
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null) params.set(k, v);
    });
    const res = await fetch(`${API}?${params.toString()}`);
    return await res.json();
  } catch (e) {
    return [];
  }
}
