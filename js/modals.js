import { tournamentStats } from "./tournament-stats.js";
import { state } from "./state.js";
import { CATEGORIES } from "./constants.js";
import { ic } from "./icons.js";
import { addAthlete, addTorneo, updateAthlete, updateTorneo, deleteTorneo, saveEstadisticas, saveConfigData, updateAthleteCosts, saveJuegoStats } from "./mutations.js";
import { escapeHtml } from "./utils.js";
import { saveSede, updateSede, addGalleryImage, saveTournamentGame } from "./api.js";
import { imageData } from "./news.js";
import { galleryCategories, galleryVideoMaxBytes, galleryVideoMaxLabel } from "./gallery.js";

export function closeModal(){
  const ov = document.getElementById("modalOverlay");
  if(ov) ov.remove();
}

export function openAddAthleteModal(){
  closeModal();
  const html = `
    <div class="modal-overlay" id="modalOverlay">
      <div class="modal">
        <div class="mh"><h3 class="dia-title">Registrar nuevo atleta</h3><button id="modalClose">${ic.x}</button></div>
        <label>Nombre</label><input id="f_nombre">
        <label>Apellido</label><input id="f_apellido">
        <div class="row2">
          <div><label>Categoría</label><select id="f_categoria">${CATEGORIES.map(c=>`<option>${c}</option>`).join("")}</select></div>
          <div><label>Edad</label><input id="f_edad" type="number" value="6"></div>
        </div>
        <label>Fecha de nacimiento</label><input id="f_fnac" type="date">
        <label>Representante</label><input id="f_rep">
        <label>Teléfono</label><input id="f_tel">
        <label>Dirección</label><input id="f_dir">
        <button class="save-btn" id="f_save" disabled>Guardar atleta</button>
      </div>
    </div>`;
  document.getElementById("app").insertAdjacentHTML("beforeend", html);
  document.getElementById("modalClose").onclick = closeModal;
  document.getElementById("modalOverlay").addEventListener("click", e=>{ if(e.target.id==="modalOverlay") closeModal(); });
  const checkValid = ()=>{
    const ok = document.getElementById("f_nombre").value.trim() && document.getElementById("f_apellido").value.trim();
    document.getElementById("f_save").disabled = !ok;
  };
  ["f_nombre","f_apellido"].forEach(id=> document.getElementById(id).addEventListener("input", checkValid));
  document.getElementById("f_save").onclick = ()=>{
    addAthlete({
      nombre: document.getElementById("f_nombre").value.trim(),
      apellido: document.getElementById("f_apellido").value.trim(),
      categoria: document.getElementById("f_categoria").value,
      edad: document.getElementById("f_edad").value,
      fechaNacimiento: document.getElementById("f_fnac").value,
      representante: document.getElementById("f_rep").value.trim(),
      telefono: document.getElementById("f_tel").value.trim(),
      direccion: document.getElementById("f_dir").value.trim(),
    });
  };
}

export function openEditAthleteModal(athleteId){
  closeModal();
  const a = state.athletes.find(x=>x.id===athleteId);
  if(!a) return;
  const html = `
    <div class="modal-overlay" id="modalOverlay">
      <div class="modal">
        <div class="mh"><h3 class="dia-title">Editar atleta</h3><button id="modalClose">${ic.x}</button></div>
        <label>Nombre</label><input id="e_nombre" value="${escapeHtml(a.nombre)}">
        <label>Apellido</label><input id="e_apellido" value="${escapeHtml(a.apellido)}">
        <div class="row2">
          <div><label>Categoría</label><select id="e_categoria">${CATEGORIES.map(c=>`<option ${c===a.categoria?"selected":""}>${c}</option>`).join("")}</select></div>
          <div><label>Edad</label><input id="e_edad" type="number" value="${a.edad}"></div>
        </div>
        <label>Fecha de nacimiento</label><input id="e_fnac" type="date" value="${a.fechaNacimiento||""}">
        <label>Representante</label><input id="e_rep" value="${escapeHtml(a.representante||"")}">
        <label>Teléfono</label><input id="e_tel" value="${escapeHtml(a.telefono||"")}">
        <label>Dirección</label><input id="e_dir" value="${escapeHtml(a.direccion||"")}">
        <label>Fecha de ingreso</label><input id="e_fing" type="date" value="${a.fechaIngreso||""}">
        <button class="save-btn" id="e_save" disabled>Guardar cambios</button>
      </div>
    </div>`;
  document.getElementById("app").insertAdjacentHTML("beforeend", html);
  document.getElementById("modalClose").onclick = closeModal;
  document.getElementById("modalOverlay").addEventListener("click", e=>{ if(e.target.id==="modalOverlay") closeModal(); });
  const checkValid = ()=>{
    const ok = document.getElementById("e_nombre").value.trim() && document.getElementById("e_apellido").value.trim();
    document.getElementById("e_save").disabled = !ok;
  };
  ["e_nombre","e_apellido"].forEach(id=> document.getElementById(id).addEventListener("input", checkValid));
  checkValid();
  document.getElementById("e_save").onclick = ()=>{
    updateAthlete(athleteId, {
      nombre: document.getElementById("e_nombre").value.trim(),
      apellido: document.getElementById("e_apellido").value.trim(),
      categoria: document.getElementById("e_categoria").value,
      edad: Number(document.getElementById("e_edad").value),
      fechaNacimiento: document.getElementById("e_fnac").value,
      representante: document.getElementById("e_rep").value.trim(),
      telefono: document.getElementById("e_tel").value.trim(),
      direccion: document.getElementById("e_dir").value.trim(),
      fechaIngreso: document.getElementById("e_fing").value,
    });
    closeModal();
    if(window.__render) window.__render();
  };
}

export function openConfigModal(){
  closeModal();
  const rows = CATEGORIES.map(c=>{
    const cfg = state.config[c] || {matricula:35, mensualidad:20};
    return `<div class="config-row">
      <div class="config-cat">${c}</div>
      <div class="config-fields">
        <div><label>Matrícula ($)</label><input type="number" min="0" class="cfg-input" data-cfg="${c}|matricula" value="${cfg.matricula}"></div>
        <div><label>Mensualidad ($)</label><input type="number" min="0" class="cfg-input" data-cfg="${c}|mensualidad" value="${cfg.mensualidad}"></div>
      </div>
    </div>`;
  }).join("");
  const html = `
    <div class="modal-overlay" id="modalOverlay">
      <div class="modal">
        <div class="mh"><h3 class="dia-title">Editar costos</h3><button id="modalClose">${ic.x}</button></div>
        <p style="font-size:12px;color:var(--muted);margin-bottom:14px;">Configura el costo de matrícula y mensualidad para cada categoría.</p>
        ${rows}
        <button class="save-btn" id="cfg_save">Guardar costos</button>
      </div>
    </div>`;
  document.getElementById("app").insertAdjacentHTML("beforeend", html);
  document.getElementById("modalClose").onclick = closeModal;
  document.getElementById("modalOverlay").addEventListener("click", e=>{ if(e.target.id==="modalOverlay") closeModal(); });
  document.getElementById("cfg_save").onclick = ()=>{
    const newConfig = {};
    CATEGORIES.forEach(c=>{
      const mat = document.querySelector(`[data-cfg="${c}|matricula"]`);
      const men = document.querySelector(`[data-cfg="${c}|mensualidad"]`);
      newConfig[c] = { matricula: Number(mat?mat.value:35), mensualidad: Number(men?men.value:20) };
    });
    saveConfigData(newConfig);
    closeModal();
  };
}

export function openAddTorneoModal(){
  closeModal();
  const html = `
    <div class="modal-overlay" id="modalOverlay">
      <div class="modal">
        <div class="mh"><h3 class="dia-title">Nuevo torneo</h3><button id="modalClose">${ic.x}</button></div>
        <label>Nombre del torneo</label><input id="t_nombre">
        <label>Fecha</label><input id="t_fecha" type="date">
        <div class="row2">
          <div><label>Categoría</label><select id="t_categoria"><option>Mixto</option>${CATEGORIES.map(c=>`<option>${c}</option>`).join("")}</select></div>
          <div><label>Monto ($)</label><input id="t_monto" type="number" value="20"></div>
        </div>
        <label>Descripción</label><textarea id="t_desc" rows="2" placeholder="Detalles del torneo..."></textarea>
        <button class="save-btn" id="t_save" disabled>Crear torneo</button>
      </div>
    </div>`;
  document.getElementById("app").insertAdjacentHTML("beforeend", html);
  document.getElementById("modalClose").onclick = closeModal;
  document.getElementById("modalOverlay").addEventListener("click", e=>{ if(e.target.id==="modalOverlay") closeModal(); });
  const checkValid = ()=>{
    const ok = document.getElementById("t_nombre").value.trim() && document.getElementById("t_fecha").value;
    document.getElementById("t_save").disabled = !ok;
  };
  ["t_nombre","t_fecha"].forEach(id=> document.getElementById(id).addEventListener("input", checkValid));
  document.getElementById("t_save").onclick = ()=>{
    addTorneo({
      nombre: document.getElementById("t_nombre").value.trim(),
      fecha: document.getElementById("t_fecha").value,
      categoria: document.getElementById("t_categoria").value,
      monto: document.getElementById("t_monto").value,
      descripcion: document.getElementById("t_desc").value.trim(),
    });
  };
}

export function openEditTorneoModal(torneoId){
  closeModal();
  const t = state.torneos.find(x=>x.id===torneoId);
  if(!t) return;
  const html = `
    <div class="modal-overlay" id="modalOverlay">
      <div class="modal">
        <div class="mh"><h3 class="dia-title">Editar torneo</h3><button id="modalClose">${ic.x}</button></div>
        <label>Nombre del torneo</label><input id="et_nombre" value="${escapeHtml(t.nombre)}">
        <label>Fecha</label><input id="et_fecha" type="date" value="${t.fecha}">
        <div class="row2">
          <div><label>Categoría</label><select id="et_categoria"><option ${!CATEGORIES.includes(t.categoria)?"selected":""}>Mixto</option>${CATEGORIES.map(c=>`<option ${c===t.categoria?"selected":""}>${c}</option>`).join("")}</select></div>
          <div><label>Monto ($)</label><input id="et_monto" type="number" value="${t.monto}"></div>
        </div>
        <label>Descripción</label><textarea id="et_desc" rows="2">${escapeHtml(t.descripcion||"")}</textarea>
        <button class="save-btn" id="et_save" disabled>Guardar cambios</button>
        <button class="save-btn red" id="et_delete" style="margin-top:8px;">Eliminar torneo</button>
      </div>
    </div>`;
  document.getElementById("app").insertAdjacentHTML("beforeend", html);
  document.getElementById("modalClose").onclick = closeModal;
  document.getElementById("modalOverlay").addEventListener("click", e=>{ if(e.target.id==="modalOverlay") closeModal(); });
  const checkValid = ()=>{
    const ok = document.getElementById("et_nombre").value.trim() && document.getElementById("et_fecha").value;
    document.getElementById("et_save").disabled = !ok;
  };
  ["et_nombre","et_fecha"].forEach(id=> document.getElementById(id).addEventListener("input", checkValid));
  checkValid();
  document.getElementById("et_save").onclick = ()=>{
    updateTorneo(torneoId, {
      nombre: document.getElementById("et_nombre").value.trim(),
      fecha: document.getElementById("et_fecha").value,
      categoria: document.getElementById("et_categoria").value,
      monto: Number(document.getElementById("et_monto").value),
      descripcion: document.getElementById("et_desc").value.trim(),
    });
  };
  document.getElementById("et_delete").onclick = ()=>{
    if(confirm("¿Eliminar este torneo? Se desasociará de todos los atletas.")){
      deleteTorneo(torneoId);
      closeModal();
    }
  };
}

export function openTorneoStatsModal(torneoId){
  closeModal();
  const t = state.torneos.find(x=>x.id===torneoId);
  if(!t) return;
  const elegibles = state.athletes.filter(a=>a.torneos.some(x=>x.torneoId===torneoId));

  const rows = elegibles.map(a=>{
    const stats = tournamentStats(a, t);
    return `<tr>
      <td style="font-weight:600;">${escapeHtml(a.nombre)} ${escapeHtml(a.apellido)}</td>
      <td><input type="number" min="0" class="st-input" data-st="${a.id}|goles" value="${stats.goles}"></td>
      <td><input type="number" min="0" class="st-input" data-st="${a.id}|asistencias" value="${stats.asistencias}"></td>
      <td><input type="number" min="0" class="st-input" data-st="${a.id}|tarjetasAmarillas" value="${stats.tarjetasAmarillas}"></td>
      <td><input type="number" min="0" class="st-input" data-st="${a.id}|tarjetasRojas" value="${stats.tarjetasRojas}"></td>
      <td><input type="number" min="0" class="st-input" data-st="${a.id}|partidosJugados" value="${stats.partidosJugados}"></td>
    </tr>`;
  }).join("");

  const html = `
    <div class="modal-overlay" id="modalOverlay">
      <div class="modal" style="max-width:600px;">
        <div class="mh"><h3 class="dia-title">Estadísticas — ${escapeHtml(t.nombre)}</h3><button id="modalClose">${ic.x}</button></div>
        <p style="font-size:12px;color:var(--muted);margin-bottom:12px;">${elegibles.length} atletas inscritos</p>
        ${elegibles.length === 0 ? '<p class="empty-msg">No hay atletas inscritos en este torneo.</p>' : `
        <div style="overflow-x:auto;">
        <table><thead><tr><th>Atleta</th><th>Goles</th><th>Asist.</th><th>TA</th><th>TR</th><th>Partidos</th></tr></thead>
        <tbody>${rows}</tbody></table></div>
        <button class="save-btn" id="st_save">Guardar estadísticas</button>`}
      </div>
    </div>`;
  document.getElementById("app").insertAdjacentHTML("beforeend", html);
  document.getElementById("modalClose").onclick = closeModal;
  document.getElementById("modalOverlay").addEventListener("click", e=>{ if(e.target.id==="modalOverlay") closeModal(); });
  const saveBtn = document.getElementById("st_save");
  if(saveBtn){
    saveBtn.onclick = ()=>{
      const entries = elegibles.map(a=>{
        const stats = { goles:0, asistencias:0, tarjetasAmarillas:0, tarjetasRojas:0, partidosJugados:0 };
        Object.keys(stats).forEach(key=>{
          const inp = document.querySelector(`[data-st="${a.id}|${key}"]`);
          if(inp) stats[key] = Number(inp.value)||0;
        });
        return { athleteId:a.id, torneoId, stats };
      });
      saveEstadisticas(entries);
      closeModal();
    };
  }
}

export function openEditAthleteCostsModal(athleteId, costType, tournamentId){
  closeModal();
  const a = state.athletes.find(x=>x.id===athleteId);
  if(!a) return;
  const catCfg = state.config[a.categoria] || {matricula:35, mensualidad:20};
  const fields = [
    ["matricula", "Matrícula", a.matricula?.monto ?? catCfg.matricula ?? 35],
    ["mensualidad", "Mensualidad", a._mensualidadMonto ?? catCfg.mensualidad ?? 20],
    ["uniforme", "Uniforme", a.uniformes?.monto ?? 0],
  ].filter(([key]) => !costType || key === costType);
  const tournament = costType === "torneo" && state.torneos.find(t => String(t.id) === String(tournamentId));
  if(costType === "torneo" && !tournament) return;
  const athleteTournaments = tournament ? [tournament] : costType ? [] : (a.torneos || [])
    .map(link => state.torneos.find(t => String(t.id) === String(link.torneoId))).filter(Boolean);
  const title = tournament?.nombre || fields[0]?.[1];
  const opener = document.activeElement;
  const tournamentCostFields = athleteTournaments.map(torneo => `<div><label for="ac-torneo-${escapeHtml(torneo.id)}">${escapeHtml(torneo.nombre)} ($)</label><input id="ac-torneo-${escapeHtml(torneo.id)}" type="number" min="0" step="0.01" required data-ac-torneo="${escapeHtml(torneo.id)}" value="${escapeHtml(a.pagosTorneos?.[torneo.id]?.monto ?? torneo.monto ?? 0)}"></div>`).join('');
  const html = `
    <div class="modal-overlay" id="modalOverlay">
      <div class="modal cost-modal" role="dialog" aria-modal="true" aria-labelledby="athleteCostTitle">
        <div class="mh"><h3 class="dia-title" id="athleteCostTitle">${escapeHtml(costType ? title : "Costos")} · ${escapeHtml(a.nombre)} ${escapeHtml(a.apellido)}</h3><button type="button" id="modalClose" aria-label="Cerrar">${ic.x}</button></div>
        <form id="athleteCostForm">
        <div class="config-row">
          <div class="config-cat">${a.categoria}</div>
          <div class="config-fields">
            ${fields.map(([key, label, amount]) => `<div><label for="ac_${key}">${label} ($)</label><input type="number" min="0" step="0.01" required id="ac_${key}" name="${key}" value="${escapeHtml(amount)}"></div>`).join("")}
            <label style="display:flex;align-items:center;gap:8px;grid-column:1/-1;"><input type="checkbox" id="ac_becado" ${a.becado ? "checked" : ""}> Atleta becado (no paga los costos)</label>
            ${tournamentCostFields}
          </div>
        </div>
        ${!costType || costType === "mensualidad" ? `<div class="config-info">
          <p>${ic.alert} La mensualidad se aplica a todos los meses pendientes del atleta.</p>
        </div>` : ""}
        <div class="cost-modal-actions">
          <button type="button" class="btn-outline" id="cancelAthleteCost">Cancelar</button>
          <button type="submit" class="save-btn">Guardar</button>
        </div>
        </form>
      </div>
    </div>`;
  document.getElementById("app").insertAdjacentHTML("beforeend", html);
  const overlay = document.getElementById("modalOverlay");
  const closeButton = document.getElementById("modalClose");
  const dismiss = () => {
    closeModal();
    opener?.focus();
  };
  closeButton.onclick = dismiss;
  document.getElementById("cancelAthleteCost").onclick = dismiss;
  overlay.onclick = event => { if (event.target === overlay) dismiss(); };
  overlay.onkeydown = event => { if (event.key === "Escape") dismiss(); };
  closeButton.focus();
  document.getElementById("athleteCostForm").onsubmit = event => {
    event.preventDefault();
    const form = event.currentTarget;
    const costs = Object.fromEntries(new FormData(form));
    const tournamentCosts = Object.fromEntries([...form.querySelectorAll('[data-ac-torneo]')].map(input => [input.dataset.acTorneo, input.value]));
    const becado = form.querySelector("#ac_becado").checked;
    closeModal();
    updateAthleteCosts(athleteId, { ...costs, tournamentCosts, becado });
  };
}

export function openJuegoModal(torneoId, juegoId){
  closeModal();
  const t = state.torneos.find(x=>x.id===torneoId);
  if(!t) return;
  const j = juegoId ? (t.juegos||[]).find(x=>x.id===juegoId) : null;
  if (juegoId && !j) return;
  const id = juegoId || crypto.randomUUID();
  const category = j?.categoria || t.categoria;
  const categories = new Set([...CATEGORIES, t.categoria, category].filter(Boolean));
  const html = `
    <div class="modal-overlay" id="modalOverlay">
      <form class="modal" id="tournamentGameForm" role="dialog" aria-modal="true" aria-labelledby="gameFormTitle">
        <div class="mh"><h3 class="dia-title" id="gameFormTitle">${j?"Editar juego":"Nuevo juego"} — ${escapeHtml(t.nombre)}</h3><button type="button" id="modalClose" aria-label="Cerrar">${ic.x}</button></div>
        <label for="j_rival">Rival</label><input id="j_rival" name="rival" required maxlength="120" value="${escapeHtml(j?.rival || "")}">
        <div class="game-form-grid">
          <div><label for="j_fecha">Fecha del juego</label><input id="j_fecha" name="fecha" required type="date" value="${escapeHtml(j?.fecha || "")}"></div>
          <div><label for="j_hora">Hora de Panamá</label><input id="j_hora" name="hora" type="time" ${!j || j.hora ? "required" : ""} value="${escapeHtml(j?.hora || "")}"></div>
        </div>
        <label for="j_categoria">Categoría</label>
        <select id="j_categoria" name="categoria" required>
          <option value="">Selecciona una categoría</option>
          ${[...categories].map(c => `<option value="${escapeHtml(c)}" ${c === category ? "selected" : ""}>${escapeHtml(c)}</option>`).join("")}
        </select>
        <label for="j_cancha">Cancha</label><input id="j_cancha" name="cancha" ${!j || j.cancha ? "required" : ""} maxlength="160" value="${escapeHtml(j?.cancha || "")}">
        <label for="j_estado">Estado</label>
        <select id="j_estado" name="estado"><option value="pendiente">Por jugar</option><option value="jugado" ${j?.estado === "jugado" ? "selected" : ""}>Jugado</option></select>
        <div class="game-form-grid ${j?.estado !== "jugado" ? "game-score-hidden" : ""}" id="j_score">
          <div><label for="j_gf">Nuestros goles</label><input id="j_gf" name="marcadorF" type="number" min="0" value="${escapeHtml(j?.marcadorF ?? 0)}"></div>
          <div><label for="j_gc">Goles del rival</label><input id="j_gc" name="marcadorC" type="number" min="0" value="${escapeHtml(j?.marcadorC ?? 0)}"></div>
        </div>
        <p class="game-save-status" role="status"></p>
        <button type="submit" class="save-btn">${j?"Guardar cambios":"Agregar juego"}</button>
      </form>
    </div>`;
  document.getElementById("app").insertAdjacentHTML("beforeend", html);
  const form = document.getElementById("tournamentGameForm");
  const button = form.querySelector('[type="submit"]');
  const status = form.querySelector('[role="status"]');
  const dismiss = () => { if (!button.disabled) closeModal(); };
  document.getElementById("modalClose").onclick = dismiss;
  form.parentElement.onclick = event => { if (event.target === form.parentElement) dismiss(); };
  form.onkeydown = event => { if (event.key === "Escape") dismiss(); };
  form.elements.rival.focus();
  form.elements.estado.onchange = () => {
    document.getElementById("j_score").classList.toggle("game-score-hidden", form.elements.estado.value !== "jugado");
  };
  form.onsubmit = async event => {
    event.preventDefault();
    if (button.disabled) return;
    const values = Object.fromEntries(new FormData(form));
    button.disabled = true;
    status.textContent = "Guardando juego…";
    try {
      await saveTournamentGame(torneoId, {
        ...values, id, marcadorF: Number(values.marcadorF), marcadorC: Number(values.marcadorC)
      }, Boolean(j));
      if (form.isConnected) {
        closeModal();
        window.__render?.();
        document.getElementById("btnAddJuego")?.focus();
      }
    } catch (error) {
      status.textContent = error.message || "No se pudo guardar el juego. Inténtalo de nuevo.";
      button.disabled = false;
    }
  };
}

export function openJuegoStatsModal(torneoId, juegoId){
  closeModal();
  const t = state.torneos.find(x=>x.id===torneoId);
  if(!t) return;
  const j = (t.juegos||[]).find(x=>x.id===juegoId);
  if(!j) return;
  const inscritos = state.athletes.filter(a=>a.torneos.some(at=>at.torneoId===torneoId));
  const rows = inscritos.map(a=>{
    const s = (a.juegosStats && a.juegosStats[torneoId] && a.juegosStats[torneoId][juegoId]) || {};
    return `<tr>
      <td style="font-weight:600;">${escapeHtml(a.nombre)} ${escapeHtml(a.apellido)}</td>
      <td><input type="number" min="0" class="st-input js-input" data-js="${a.id}|goles" value="${s.goles||0}"></td>
      <td><input type="number" min="0" class="st-input js-input" data-js="${a.id}|asistencias" value="${s.asistencias||0}"></td>
      <td><input type="number" min="0" class="st-input js-input" data-js="${a.id}|tarjetasAmarillas" value="${s.tarjetasAmarillas||0}"></td>
      <td><input type="number" min="0" class="st-input js-input" data-js="${a.id}|tarjetasRojas" value="${s.tarjetasRojas||0}"></td>
    </tr>`;
  }).join("");
  const html = `
    <div class="modal-overlay" id="modalOverlay">
      <div class="modal" style="max-width:620px;">
        <div class="mh"><h3 class="dia-title">Estadísticas del juego — vs ${escapeHtml(j.rival)}</h3><button id="modalClose">${ic.x}</button></div>
        <p style="font-size:12px;color:var(--muted);margin-bottom:12px;">${escapeHtml(t.nombre)} · ${j.fecha} · ${inscritos.length} atletas inscritos</p>
        ${inscritos.length === 0 ? '<p class="empty-msg">No hay atletas inscritos en este torneo.</p>' : `
        <div style="overflow-x:auto;">
        <table><thead><tr><th>Atleta</th><th>Goles</th><th>Asist.</th><th>TA</th><th>TR</th></tr></thead>
        <tbody>${rows}</tbody></table></div>
        <button class="save-btn" id="js_save">Guardar estadísticas del juego</button>`}
      </div>
    </div>`;
  document.getElementById("app").insertAdjacentHTML("beforeend", html);
  document.getElementById("modalClose").onclick = closeModal;
  document.getElementById("modalOverlay").addEventListener("click", e=>{ if(e.target.id==="modalOverlay") closeModal(); });
  const saveBtn = document.getElementById("js_save");
  if(saveBtn){
    saveBtn.onclick = ()=>{
      const entries = inscritos.map(a=>{
        const stats = { goles:0, asistencias:0, tarjetasAmarillas:0, tarjetasRojas:0 };
        Object.keys(stats).forEach(key=>{
          const inp = document.querySelector(`[data-js="${a.id}|${key}"]`);
          if(inp) stats[key] = Number(inp.value)||0;
        });
        return { athleteId:a.id, stats };
      });
      saveJuegoStats(torneoId, juegoId, entries);
      closeModal();
    };
  }
}

export function openAddSedeModal(){
  closeModal();
  const html = `
    <div class="modal-overlay" id="modalOverlay">
      <div class="modal">
        <div class="mh"><h3 class="dia-title">Nueva sede</h3><button id="modalClose">${ic.x}</button></div>
        <label>Nombre</label><input id="s_nombre" placeholder="Ej: Brisas del Golf">
        <label>Código</label><input id="s_codigo" placeholder="Ej: BR" maxlength="4" style="text-transform:uppercase;">
        <label>Dirección</label><input id="s_direccion" placeholder="Dirección completa">
        <label>Teléfono</label><input id="s_telefono" placeholder="+507 000-0000">
        <label>Email</label><input id="s_email" type="email" placeholder="sede@deportivoitalia.com">
        <label>Descripción</label><textarea id="s_descripcion" rows="2" placeholder="Descripción de la sede..."></textarea>
        <label>Imagen principal (URL)</label><input id="s_imagen" placeholder="https://...">
        <label>Logo (URL)</label><input id="s_logo" placeholder="https://...">
        <button class="save-btn" id="s_save" disabled>Crear sede</button>
      </div>
    </div>`;
  document.getElementById("app").insertAdjacentHTML("beforeend", html);
  document.getElementById("modalClose").onclick = closeModal;
  document.getElementById("modalOverlay").addEventListener("click", e=>{ if(e.target.id==="modalOverlay") closeModal(); });
  const checkValid = ()=>{
    const ok = document.getElementById("s_nombre").value.trim() && document.getElementById("s_codigo").value.trim();
    document.getElementById("s_save").disabled = !ok;
  };
  ["s_nombre","s_codigo"].forEach(id=> document.getElementById(id).addEventListener("input", checkValid));
  document.getElementById("s_save").onclick = async ()=>{
    const sedeData = {
      id: "sed_" + Date.now().toString(36),
      nombre: document.getElementById("s_nombre").value.trim(),
      codigo: document.getElementById("s_codigo").value.trim().toUpperCase(),
      estado: "activa",
      direccion: document.getElementById("s_direccion").value.trim(),
      telefono: document.getElementById("s_telefono").value.trim(),
      email: document.getElementById("s_email").value.trim(),
      descripcion: document.getElementById("s_descripcion").value.trim(),
      imagen_principal: document.getElementById("s_imagen").value.trim(),
      logo: document.getElementById("s_logo").value.trim(),
    };
    await saveSede(sedeData);
    state.sedes.push(sedeData);
    closeModal();
    if(window.__render) window.__render();
  };
}

export function openEditSedeModal(sedeId){
  closeModal();
  const s = state.sedes.find(x=>x.id===sedeId);
  if(!s) return;
  const html = `
    <div class="modal-overlay" id="modalOverlay">
      <div class="modal">
        <div class="mh"><h3 class="dia-title">Editar sede: ${escapeHtml(s.nombre)}</h3><button id="modalClose">${ic.x}</button></div>
        <label>Nombre</label><input id="es_nombre" value="${escapeHtml(s.nombre)}">
        <label>Código</label><input id="es_codigo" value="${escapeHtml(s.codigo)}" maxlength="4" style="text-transform:uppercase;" disabled>
        <label>Estado</label>
        <select id="es_estado">
          <option value="activa" ${s.estado==="activa"?"selected":""}>Activa</option>
          <option value="inactiva" ${s.estado==="inactiva"?"selected":""}>Inactiva</option>
        </select>
        <label>Dirección</label><input id="es_direccion" value="${escapeHtml(s.direccion||"")}">
        <label>Teléfono</label><input id="es_telefono" value="${escapeHtml(s.telefono||"")}">
        <label>Email</label><input id="es_email" type="email" value="${escapeHtml(s.email||"")}">
        <label>Descripción</label><textarea id="es_descripcion" rows="2">${escapeHtml(s.descripcion||"")}</textarea>
        <label>Imagen principal (URL)</label><input id="es_imagen" value="${escapeHtml(s.imagen_principal||"")}">
        <label>Logo (URL)</label><input id="es_logo" value="${escapeHtml(s.logo||"")}">
        <button class="save-btn" id="es_save">Guardar cambios</button>
        <button class="save-btn red" id="es_delete" style="margin-top:8px;">Eliminar sede</button>
      </div>
    </div>`;
  document.getElementById("app").insertAdjacentHTML("beforeend", html);
  document.getElementById("modalClose").onclick = closeModal;
  document.getElementById("modalOverlay").addEventListener("click", e=>{ if(e.target.id==="modalOverlay") closeModal(); });
  document.getElementById("es_save").onclick = async ()=>{
    const updates = {
      nombre: document.getElementById("es_nombre").value.trim(),
      estado: document.getElementById("es_estado").value,
      direccion: document.getElementById("es_direccion").value.trim(),
      telefono: document.getElementById("es_telefono").value.trim(),
      email: document.getElementById("es_email").value.trim(),
      descripcion: document.getElementById("es_descripcion").value.trim(),
      imagen_principal: document.getElementById("es_imagen").value.trim(),
      logo: document.getElementById("es_logo").value.trim(),
    };
    await updateSede(sedeId, updates);
    Object.assign(s, updates);
    closeModal();
    if(window.__render) window.__render();
  };
  document.getElementById("es_delete").onclick = ()=>{
    if(confirm("¿Eliminar esta sede? Esta acción no se puede deshacer.")){
      fetch("/api/data", {
        method: "DELETE",
        headers: {"Content-Type":"application/json"},
        body: JSON.stringify({ key: "sedes", itemId: sedeId })
      }).then(r=>r.json()).then(d=>{
        if(d.success){
          state.sedes = state.sedes.filter(x=>x.id!==sedeId);
          closeModal();
          if(window.__render) window.__render();
        }
      });
    }
  };
}

export function openAddGaleriaModal(){
  closeModal();
  const html = `
    <div class="modal-overlay" id="modalOverlay">
      <div class="modal">
        <div class="mh"><h3 class="dia-title">Agregar fotos o video</h3><button id="modalClose">${ic.x}</button></div>
        <label for="g_file">Examinar archivos</label>
        <input id="g_file" type="file" multiple accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,.mp4,.webm" aria-describedby="g_formats">
        <p id="g_formats">Varias fotos JPG, PNG o WebP de hasta 20 MB cada una, o un video MP4 o WebM de hasta ${galleryVideoMaxLabel}.</p>
        <label for="g_url">O enlace directo a la imagen</label><input id="g_url" type="url" placeholder="https://...">
        <label for="g_desc">Descripción para todos los archivos</label><input id="g_desc" placeholder="Descripción opcional">
        <label>Categoría</label>
        <select id="g_categoria">
          ${galleryCategories.map(category => `<option>${category}</option>`).join("")}
        </select>
        <button class="save-btn" id="g_save" disabled>Publicar en galería</button>
        <p id="g_status" role="status"></p>
      </div>
    </div>`;
  document.getElementById("app").insertAdjacentHTML("beforeend", html);
  const file = document.getElementById("g_file");
  const link = document.getElementById("g_url");
  const save = document.getElementById("g_save");
  const status = document.getElementById("g_status");
  let saving = false;
  let pendingFiles = [];
  let galleryChanged = false;
  const dismiss = () => {
    if (saving) return;
    closeModal();
    if (galleryChanged) window.__render?.();
  };
  document.getElementById("modalClose").onclick = dismiss;
  document.getElementById("modalOverlay").addEventListener("click", e => { if (e.target.id === "modalOverlay") dismiss(); });
  const updateButton = () => { save.disabled = saving || !(pendingFiles.length || link.value.trim()); };
  file.onchange = () => {
    pendingFiles = Array.from(file.files);
    status.textContent = pendingFiles.length ? `${pendingFiles.length} archivo(s) seleccionado(s).` : "";
    updateButton();
  };
  link.oninput = updateButton;
  save.onclick = async () => {
    const isVideo = selected => /\.(mp4|webm)$/i.test(selected.name);
    if (pendingFiles.length > 1 && pendingFiles.some(isVideo)) {
      status.textContent = "Selecciona varias fotos o carga el video por separado.";
      return;
    }
    saving = true;
    file.disabled = link.disabled = true;
    updateButton();
    status.textContent = "Guardando archivo…";
    const newImage = {
      descripcion: document.getElementById("g_desc").value.trim(),
      categoria: document.getElementById("g_categoria").value
    };
    try {
      const url = link.value.trim();
      if (pendingFiles.length && !pendingFiles.some(isVideo)) {
        const files = pendingFiles;
        const failed = [];
        const errors = [];
        for (const [index, selected] of files.entries()) {
          status.textContent = `Publicando foto ${index + 1} de ${files.length}…`;
          try {
            const imageUrl = await imageData(selected);
            await addGalleryImage({ ...newImage, url: imageUrl });
            galleryChanged = true;
          } catch (error) {
            failed.push(selected);
            errors.push(`${selected.name}: ${error.message}`);
          }
        }
        pendingFiles = failed;
        file.value = "";
        if (!failed.length) link.value = "";
        status.textContent = `Fotos publicadas: ${files.length - failed.length} de ${files.length}.`;
        if (failed.length) status.textContent += ` ${errors.join(" · ")} Pulsa Publicar para reintentar las pendientes.`;
        return;
      }
      const selected = pendingFiles[0];
      if (selected) {
        if (!selected.size || selected.size > galleryVideoMaxBytes) {
          throw new Error(`Selecciona un video de hasta ${galleryVideoMaxLabel}.`);
        }
        newImage.tipo = "video";
        newImage.mime = /\.mp4$/i.test(selected.name) ? "video/mp4" : "video/webm";
        newImage.video = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result).split(",")[1]);
          reader.onerror = () => reject(new Error("No se pudo leer el video."));
          reader.readAsDataURL(selected);
        });
      } else {
        if (!/^https:\/\//i.test(url) || !link.validity.valid) {
          throw new Error("Selecciona un archivo o pega un enlace HTTPS a la imagen.");
        }
        const image = new Image();
        image.src = url;
        await image.decode().catch(() => { throw new Error("El enlace no abre una imagen. Carga el archivo directamente."); });
        newImage.url = url;
      }
      await addGalleryImage(newImage);
      closeModal();
      if (window.__render) window.__render();
    } catch (error) {
      status.textContent = error.message;
    } finally {
      saving = false;
      file.disabled = link.disabled = false;
      updateButton();
    }
  };
}
