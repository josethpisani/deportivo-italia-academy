import { renderUniformPayments, renderParentEvaluations, renderParentGameCalendar, renderParentUpcomingGames } from "./portal-records.js";
import { tournamentStats } from "./tournament-stats.js";
import { state } from "./state.js";
import { attachNewsEvents, imageData, loadNews } from "./news.js";
import { athletePhoto } from "./athlete-photo.js";
import { galleryGroups, galleryMedia } from "./gallery.js";
import { CATEGORIES, normalizeCategory } from "./constants.js";
import { MAX_TRIAL_AGE } from "./trial-date-time.js";
import { ic } from "./icons.js";
import { toggleAttendance, setMatricula, setTorneoEnrollment, saveObservaciones, setMensualidad, markAllMensualidades, saveStatsGenerales, saveObservacionesStats, saveEvaluacion, deleteEvaluacion, deleteAthlete, deleteJuego, deleteTorneo, updateAthleteCosts, setUniformePago } from "./mutations.js";
import { openAddAthleteModal, openAddTorneoModal, openEditAthleteModal, openEditTorneoModal, openTorneoStatsModal, openConfigModal, openEditAthleteCostsModal, openJuegoModal, openJuegoStatsModal, openAddSedeModal, openEditSedeModal, openAddGaleriaModal } from "./modals.js";
import { dayNameFromDate, escapeHtml } from "./utils.js";
import { gameAttendanceHistory } from "./game-attendance.js";
import { loadData, saveSede, updateSede, saveSiteContent, deleteGalleryItem, getTrialRequests } from "./api.js";

document.addEventListener("error", event => {
  if (event.target instanceof HTMLImageElement && event.target.classList.contains("athlete-photo")) {
    event.target.hidden = true;
  }
}, true);

export function attachEvents(){
  const photoForm = document.getElementById("athletePhotoForm");
  if (photoForm) photoForm.onsubmit = async event => {
    event.preventDefault();
    const button = photoForm.querySelector("button");
    const status = photoForm.querySelector('[role="status"]');
    const file = photoForm.elements.photo.files[0];
    if (!file) return;
    const query = new URLSearchParams({ key: "athlete_photo", id: state.selectedId, sede_id: state.currentSede.id });
    button.disabled = true;
    status.textContent = "Guardando foto…";
    try {
      const photo = await imageData(file);
      const response = await fetch(`/api/data?${query}`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ photo })
      });
      if (!response.ok) throw new Error((await response.json()).error || "No se pudo guardar la foto.");
      const preview = document.querySelector(".profile-head .athlete-photo");
      if (photoForm.isConnected && preview) {
        preview.src = photo;
        preview.hidden = false;
      }
      photoForm.reset();
      status.textContent = "Foto guardada.";
    } catch (error) {
      status.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  };
  attachNewsEvents();
  document.querySelectorAll("[data-nav]").forEach(btn=>{
    btn.onclick = ()=>{ state.view = btn.dataset.nav; if(state.view === "admin") { state.staffYear = new Date().getFullYear(); state.mensualMonth = `${state.staffYear}-${state.mensualMonth.slice(5)}`; } if(state.view!=="atleta-detail") state.selectedId=null; if(state.view!=="estadisticas") state.statsAthleteId=null; if(state.view!=="evaluaciones"){ state.evalAthleteId=null; state.evalEditingId=null; } if(state.view!=="torneos" && state.view!=="torneo-detail") state.torneoId=null; if(window.__render) window.__render(); };
  });
  document.querySelectorAll("[data-goto-cat]").forEach(btn=>{
    btn.onclick = ()=>{ state.activeCategory = btn.dataset.gotoCat; state.view="atleta-list"; if(window.__render) window.__render(); };
  });
  document.querySelectorAll("[data-cat]").forEach(btn=>{
    btn.onclick = ()=>{ state.activeCategory = btn.dataset.cat; if(window.__render) window.__render(); };
  });
  const searchInput = document.getElementById("searchInput");
  if(searchInput){
    searchInput.oninput = (e)=>{ state.search = e.target.value; if(window.__render) window.__render(); document.getElementById("searchInput").focus(); document.getElementById("searchInput").selectionStart = document.getElementById("searchInput").selectionEnd = state.search.length; };
  }
  document.querySelectorAll("[data-open]").forEach(btn=>{
    btn.onclick = ()=>{ state.selectedId = btn.dataset.open; state.athleteReadOnly = btn.dataset.openAdmin !== "true"; state.view = "atleta-detail"; if(window.__render) window.__render(); };
  });
  const backBtn = document.getElementById("btnBack");
  if(backBtn) backBtn.onclick = ()=>{ state.athleteReadOnly = true; state.view="atleta-list"; if(window.__render) window.__render(); };
  const addAthBtn = document.getElementById("btnAddAthlete");
  if(addAthBtn) addAthBtn.onclick = openAddAthleteModal;
  const editAthBtn = document.getElementById("btnEditAthlete");
  if(editAthBtn) editAthBtn.onclick = ()=> openEditAthleteModal(state.selectedId);
  const deleteAthBtn = document.getElementById("btnDeleteAthlete");
  if(deleteAthBtn) deleteAthBtn.onclick = ()=> deleteAthlete(state.selectedId);
  const addTorBtn = document.getElementById("btnAddTorneo");
  if(addTorBtn) addTorBtn.onclick = openAddTorneoModal;
  const editConfigBtn = document.getElementById("btnEditConfig");
  if(editConfigBtn) editConfigBtn.onclick = openConfigModal;
  document.querySelectorAll("[data-edit-torneo]").forEach(btn=>{
    btn.onclick = ()=> openEditTorneoModal(btn.dataset.editTorneo);
  });
  document.querySelectorAll("[data-delete-tournament]").forEach(btn => {
    btn.onclick = () => {
      if (confirm("¿Eliminar este torneo? Se desasociará de todos los atletas.")) deleteTorneo(btn.dataset.deleteTournament);
    };
  });
  document.querySelectorAll("[data-attend]").forEach(btn=>{
    btn.onclick = ()=>{
      const [athleteId, type, dateKey, status] = btn.dataset.attend.split("|");
      toggleAttendance(athleteId, type, dateKey, status);
    };
  });
  document.querySelectorAll("[data-admintab]").forEach(btn=>{
    btn.onclick = ()=>{ state.adminTab = btn.dataset.admintab; if(window.__render) window.__render(); };
  });
  const newsTab = document.querySelector('[data-admintab="news"]');
  if (newsTab) newsTab.onclick = async () => {
    state.adminTab = "news";
    window.__render?.();
    try {
      await loadNews();
      if (state.view === "admin" && state.adminTab === "news") window.__render?.();
    } catch (error) {
      const message = document.getElementById("newsMessage");
      if (message) message.textContent = error.message;
    }
  };
  document.querySelectorAll('[data-admincat]').forEach(btn=>{
    btn.onclick = () => { state.adminCategory = btn.dataset.admincat; if (window.__render) window.__render(); };
  });
  document.querySelectorAll('[data-adminview]').forEach(btn=>{
    btn.onclick = () => { state.adminViewMode = btn.dataset.adminview; if (window.__render) window.__render(); };
  });
  const staffYearSelect = document.getElementById('staffYearSelect');
  if (staffYearSelect) staffYearSelect.onchange = () => {
    state.staffYear = Number(staffYearSelect.value);
    state.mensualMonth = `${state.staffYear}-${state.mensualMonth.slice(5)}`;
    if (state.view === 'asistencia') state.regDate = `${state.staffYear}-01-05`;
    if (window.__render) window.__render();
  };
  const adminSidebar = document.querySelector('.admin-sidebar');
  const adminTabs = document.querySelector('.admin-sidebar .admin-tabs');
  if (adminSidebar && adminTabs && !document.getElementById('adminMenuToggle')) {
    adminSidebar.insertAdjacentHTML('afterbegin', '<button type="button" id="adminMenuToggle" class="admin-menu-toggle" aria-expanded="false" aria-controls="adminSectionTabs">☰ <span>Menú de administración</span></button>');
    adminTabs.id = 'adminSectionTabs';
    document.getElementById('adminMenuToggle').onclick = () => {
      const open = adminSidebar.classList.toggle('menu-open');
      document.getElementById('adminMenuToggle').setAttribute('aria-expanded', String(open));
    };
  }
  document.querySelectorAll("[data-matricula]").forEach(btn=>{
    btn.onclick = ()=>{
      const [id, estado] = btn.dataset.matricula.split("|");
      setMatricula(id, estado);
    };
  });
  document.querySelectorAll("[data-remove-tournament-athlete]").forEach(btn=>{
    btn.onclick = ()=>{
      const { removeTournamentAthlete: athleteId, tournamentId: torneoId } = btn.dataset;
      if (confirm("¿Quitar al atleta de este torneo?")) setTorneoEnrollment(athleteId, torneoId, false);
    };
  });
  document.querySelectorAll("[data-enroll-tournament]").forEach(form => {
    const { category, athleteId: athleteSelect } = form.elements;
    const submit = form.querySelector('[type="submit"]');
    const refresh = () => {
      const candidates = state.athletes.filter(athlete =>
        normalizeCategory(athlete.categoria) === category.value &&
        !(athlete.torneos || []).some(link => link.torneoId === form.dataset.enrollTournament)
      );
      athleteSelect.replaceChildren(new Option(candidates.length ? "Selecciona un atleta" : "No hay atletas disponibles en esta categoría", ""));
      candidates.sort((a, b) => `${a.nombre} ${a.apellido}`.localeCompare(`${b.nombre} ${b.apellido}`, "es")).forEach(athlete => {
        athleteSelect.add(new Option(`${athlete.nombre} ${athlete.apellido}`, athlete.id));
      });
      athleteSelect.disabled = submit.disabled = candidates.length === 0;
    };
    category.onchange = refresh;
    refresh();
    form.onsubmit = event => {
      event.preventDefault();
      const athleteId = form.elements.athleteId.value;
      if (athleteId) setTorneoEnrollment(athleteId, form.dataset.enrollTournament, true);
    };
  });
  document.querySelectorAll("[data-tournament-guests]").forEach(panel => {
    const select = panel.querySelector("[data-guest-sede]");
    const category = panel.querySelector("[data-guest-category]");
    const roster = panel.querySelector("[data-guest-roster]");
    const status = panel.querySelector('[role="status"]');
    const request = async (athleteSedeId, change) => {
      const params = new URLSearchParams({ key: "tournament_guests", tournamentId: panel.dataset.tournamentGuests, athleteSedeId, category: category.value });
      const response = await fetch(`/api/data?${params}`, change ? {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(change)
      } : { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "No se pudo actualizar la inscripción.");
      return result;
    };
    const refresh = async (change) => {
      const sede = select.value;
      roster.replaceChildren();
      status.textContent = "";
      if (!sede) return;
      select.disabled = category.disabled = true;
      status.textContent = change ? "Guardando inscripción…" : "Buscando atletas…";
      try {
        if (change) await request(sede, change);
        const { candidates } = await request(sede);
        const enrolled = candidates.filter(athlete => athlete.enrolled);
        const available = candidates.filter(athlete => !athlete.enrolled);
        const name = athlete => escapeHtml(`${athlete.nombre} ${athlete.apellido} · ${athlete.categoria}`);
        roster.innerHTML = `
          ${enrolled.length ? `<h4>Atletas invitados inscritos</h4><ul class="admin-tournament-roster">${enrolled.map(athlete =>
            `<li class="admin-tournament-athlete"><strong>${name(athlete)}</strong><button type="button" class="btn-outline" data-remove-guest="${escapeHtml(athlete.id)}">Quitar</button></li>`).join("")}</ul>` : ""}
          ${available.length ? `<form class="admin-tournament-enrollment">
            <label>Atleta de la categoría<select name="athlete" required><option value="">Selecciona un atleta</option>
              ${available.map(athlete => `<option value="${escapeHtml(athlete.id)}">${name(athlete)}</option>`).join("")}
            </select></label><button class="btn-primary" type="submit">Inscribir</button>
          </form>` : "<p>No hay otros atletas disponibles en esta categoría.</p>"}`;
        const form = roster.querySelector("form");
        if (form) form.onsubmit = event => {
          event.preventDefault();
          void refresh({ athleteId: form.elements.athlete.value, enrolled: true });
        };
        roster.querySelectorAll("[data-remove-guest]").forEach(button => {
          button.onclick = () => {
            if (confirm("¿Quitar a este atleta del torneo?")) void refresh({ athleteId: button.dataset.removeGuest, enrolled: false });
          };
        });
        status.textContent = change ? (change.enrolled ? "Atleta inscrito." : "Inscripción retirada.") : "";
      } catch (error) {
        status.textContent = error.message;
      } finally {
        select.disabled = category.disabled = false;
      }
    };
    select.onchange = () => {
      category.selectedIndex = 0;
      void refresh();
    };
    category.onchange = () => void refresh();
  });
  const btnViewGrid = document.getElementById("btnViewGrid");
  if(btnViewGrid) btnViewGrid.onclick = ()=>{ state.athViewMode="grid"; if(window.__render) window.__render(); };
  const btnViewList = document.getElementById("btnViewList");
  if(btnViewList) btnViewList.onclick = ()=>{ state.athViewMode="list"; if(window.__render) window.__render(); };
  document.querySelectorAll('[data-staff-view]').forEach(btn=>{
    btn.onclick = () => { state.athViewMode = btn.dataset.staffView; if(window.__render) window.__render(); };
  });

  const btnSaveObs = document.getElementById("btnSaveObs");
  if(btnSaveObs) btnSaveObs.onclick = ()=>{
    const text = document.getElementById("observacionesText").value;
    saveObservaciones(state.selectedId, text);
    btnSaveObs.textContent = "Guardado!";
    setTimeout(()=>{ btnSaveObs.textContent = "Guardar notas"; }, 1500);
  };

  const regTipoSelect = document.getElementById("regTipoSelect");
  if(regTipoSelect) regTipoSelect.onchange = (e)=>{ state.regTipo = e.target.value; if(window.__render) window.__render(); };
  const regDateInput = document.getElementById("regDateInput");
  if(regDateInput) regDateInput.onchange = (e)=>{ state.regDate = e.target.value; if(window.__render) window.__render(); };
  const regGameSelect = document.getElementById("regGameSelect");
  if (regGameSelect) regGameSelect.onchange = () => {
    state.regGameKey = regGameSelect.value;
    window.__render?.();
  };
  const regTournamentCategory = document.getElementById("regTournamentCategory");
  if (regTournamentCategory) regTournamentCategory.onchange = () => {
    state.regTournamentCategory = regTournamentCategory.value;
    state.regGameKey = "";
    window.__render?.();
    document.getElementById("regGameSelect")?.focus();
  };
  document.querySelectorAll("[data-regcat]").forEach(btn=>{
    btn.onclick = ()=>{ state.regCategory = btn.dataset.regcat; if(window.__render) window.__render(); };
  });
  document.querySelectorAll("[data-regattend]").forEach(btn=>{
    btn.onclick = ()=>{
      const [athleteId, status] = btn.dataset.regattend.split("|");
      const dateKey = state.regTipo === "game" ? state.regGameKey :
        state.regDate && `${state.regDate}|${dayNameFromDate(state.regDate)}`;
      toggleAttendance(athleteId, state.regTipo, dateKey, status);
    };
  });
  document.querySelectorAll("[data-mensualmonth]").forEach(btn=>{
    btn.onclick = ()=>{ state.mensualMonth = btn.dataset.mensualmonth; if(window.__render) window.__render(); };
  });
  document.querySelectorAll("[data-mensualidad]").forEach(btn=>{
    btn.onclick = ()=>{
      const [athleteId, mes, flag] = btn.dataset.mensualidad.split("|");
      setMensualidad(athleteId, mes, flag==="1");
    };
  });
  document.querySelectorAll("[data-uniforme]").forEach(btn=>{
    btn.onclick = ()=>{
      const [athleteId, estado] = btn.dataset.uniforme.split("|");
      setUniformePago(athleteId, estado);
    };
  });
  const btnInitMes = document.getElementById("btnInitMensualidades");
  if(btnInitMes) btnInitMes.onclick = ()=> markAllMensualidades(state.mensualMonth);
  document.querySelectorAll("[data-edit-costs]").forEach(btn=>{
    btn.onclick = ()=> openEditAthleteCostsModal(btn.dataset.editCosts, btn.dataset.costType, btn.dataset.costTournament);
  });

  document.querySelectorAll("[data-statscat]").forEach(btn=>{
    btn.onclick = ()=>{ state.statsCategory = btn.dataset.statscat; if(window.__render) window.__render(); };
  });
  document.querySelectorAll("[data-statsplayer]").forEach(btn=>{
    btn.onclick = ()=>{ state.statsAthleteId = btn.dataset.statsplayer; if(window.__render) window.__render(); };
  });
  const btnBackStats = document.getElementById("btnBackStats");
  if(btnBackStats) btnBackStats.onclick = ()=>{ state.statsAthleteId = null; if(window.__render) window.__render(); };
  const btnSaveStats = document.getElementById("btnSaveStats");
  if(btnSaveStats) btnSaveStats.onclick = ()=>{
    const stats = {};
    document.querySelectorAll(".sg-input").forEach(inp=>{
      stats[inp.dataset.sgkey] = Number(inp.value)||0;
    });
    saveStatsGenerales(state.statsAthleteId, stats);
    btnSaveStats.textContent = "Guardado!";
    setTimeout(()=>{ btnSaveStats.innerHTML = ic.check + " Guardar estadísticas"; }, 1500);
  };
  const btnSaveStatsObs = document.getElementById("btnSaveStatsObs");
  if(btnSaveStatsObs) btnSaveStatsObs.onclick = ()=>{
    const text = document.getElementById("statsObservacionesText").value;
    saveObservacionesStats(state.statsAthleteId, text);
    btnSaveStatsObs.textContent = "Guardado!";
    setTimeout(()=>{ btnSaveStatsObs.textContent = "Guardar notas"; }, 1500);
  };
  document.querySelectorAll("[data-evalcat]").forEach(btn=>{
    btn.onclick = ()=>{ state.evalCategory = btn.dataset.evalcat; if(window.__render) window.__render(); };
  });
  document.querySelectorAll("[data-evalplayer]").forEach(btn=>{
    btn.onclick = ()=>{ state.evalAthleteId = btn.dataset.evalplayer; if(window.__render) window.__render(); };
  });
  const btnBackEval = document.getElementById("btnBackEval");
  if(btnBackEval) btnBackEval.onclick = ()=>{ state.evalAthleteId = null; if(window.__render) window.__render(); };
  document.querySelectorAll(".eval-range").forEach(inp=>{
    const idx = inp.closest(".stat-input-card")?.querySelector(".eval-range-val");
    if(idx) idx.textContent = inp.value;
    inp.oninput = ()=>{ if(idx) idx.textContent = inp.value; };
  });
  const btnSaveEval = document.getElementById("btnSaveEval");
  if(btnSaveEval) btnSaveEval.onclick = ()=>{
    const items = {};
    document.querySelectorAll(".eval-range").forEach(inp=>{
      items[inp.dataset.item] = Number(inp.value);
    });
    const editId = document.getElementById("evalEditId")?.value || "";
    saveEvaluacion(state.evalAthleteId, {
      id: editId || undefined,
      periodo: document.getElementById("evalPeriodo")?.value || new Date().toISOString().slice(0,7),
      items,
      descripcion: document.getElementById("evalDescripcion")?.value?.trim() || "",
      observaciones: document.getElementById("evalObservaciones")?.value?.trim() || "",
    });
    state.evalEditingId = null;
  };
  const btnCancelEval = document.getElementById("btnCancelEval");
  if(btnCancelEval) btnCancelEval.onclick = ()=>{ state.evalEditingId = null; if(window.__render) window.__render(); };
  document.querySelectorAll("[data-edit-eval]").forEach(btn=>{
    btn.onclick = ()=>{ state.evalEditingId = btn.dataset.editEval; if(window.__render) window.__render(); };
  });
  document.querySelectorAll("[data-delete-eval]").forEach(btn=>{
    btn.onclick = ()=>{
      if(confirm("¿Eliminar esta evaluación?")){
        deleteEvaluacion(state.evalAthleteId, btn.dataset.deleteEval);
      }
    };
  });

  document.querySelectorAll("[data-torcard]").forEach(btn=>{
    btn.onclick = ()=>{ state.torneoId = btn.dataset.torcard; state.view = "torneo-detail"; if(window.__render) window.__render(); };
  });
  const calendarTournament = document.getElementById("calendarTournament");
  if (calendarTournament) calendarTournament.onchange = () => {
    state.torneoId = calendarTournament.value || null;
    window.__render?.();
    document.getElementById("calendarTournament")?.focus();
  };
  const btnBackTorneo = document.getElementById("btnBackTorneo");
  if(btnBackTorneo) btnBackTorneo.onclick = ()=>{ state.view="torneos"; if(window.__render) window.__render(); };
  const btnAddJuego = document.getElementById("btnAddJuego");
  if(btnAddJuego) btnAddJuego.onclick = ()=> openJuegoModal(state.torneoId);
  document.querySelectorAll("[data-game-attendance]").forEach(btn => {
    btn.onclick = () => {
      state.regGameKey = btn.dataset.gameAttendance;
      state.regTournamentCategory = "";
      state.regTipo = "game";
      state.regCategory = "Todos";
      state.view = "asistencia";
      window.__render?.();
    };
  });
  document.querySelectorAll("[data-edit-juego]").forEach(btn=>{
    btn.onclick = ()=> openJuegoModal(state.torneoId, btn.dataset.editJuego);
  });
  document.querySelectorAll("[data-del-juego]").forEach(btn=>{
    btn.onclick = ()=>{
      if(confirm("¿Eliminar este juego? Se quitarán sus estadísticas de los atletas.")){
        deleteJuego(state.torneoId, btn.dataset.delJuego);
      }
    };
  });
  document.querySelectorAll("[data-juego-stats]").forEach(btn=>{
    btn.onclick = ()=> openJuegoStatsModal(state.torneoId, btn.dataset.juegoStats);
  });
  document.querySelectorAll("[data-torstats]").forEach(btn=>{
    btn.onclick = ()=> openTorneoStatsModal(state.torneoId);
  });

  // --- New: Admin - Sedes & Site Content Management ---
  const btnAddSede = document.getElementById("btnAddSede");
  if (btnAddSede) btnAddSede.onclick = openAddSedeModal;

  document.querySelectorAll("[data-edit-sede]").forEach(btn=>{
    btn.onclick = ()=> openEditSedeModal(btn.dataset.editSede);
  });

  document.querySelectorAll("[data-delete-sede]").forEach(btn=>{
    btn.onclick = async ()=>{
      if(confirm("¿Eliminar esta sede? Esta acción no se puede deshacer.")){
        const res = await fetch("/api/data", {
          method: "DELETE",
          headers: {"Content-Type":"application/json"},
          body: JSON.stringify({ key: "sedes", itemId: btn.dataset.deleteSede })
        });
        const d = await res.json();
        if (d.success) {
          state.sedes = state.sedes.filter(s => s.id !== btn.dataset.deleteSede);
          if (window.__render) window.__render();
        }
      }
    };
  });

  const btnSaveSiteContent = document.getElementById("btnSaveSiteContent");
  if (btnSaveSiteContent) {
    btnSaveSiteContent.onclick = async () => {
      const content = {
        hero: {
          title: document.getElementById("siteHeroTitle")?.value || "",
          subtitle: document.getElementById("siteHeroSubtitle")?.value || "",
          ctaPrimary: document.getElementById("siteHeroCtaPrimary")?.value || "",
          ctaSecondary: document.getElementById("siteHeroCtaSecondary")?.value || ""
        },
        nosotros: {
          historia: document.getElementById("siteHistoria")?.value || "",
          mision: document.getElementById("siteMision")?.value || "",
          vision: document.getElementById("siteVision")?.value || "",
          valores: document.getElementById("siteValores")?.value || "",
          filosofia: document.getElementById("siteFilosofia")?.value || "",
          metodologia: document.getElementById("siteMetodologia")?.value || ""
        },
        contacto: {
          telefono: document.getElementById("siteTelefono")?.value || "",
          whatsapp: document.getElementById("siteWhatsapp")?.value || "",
          email: document.getElementById("siteEmail")?.value || ""
        }
      };
      await saveSiteContent(content);
      state.siteContent = { ...state.siteContent, ...content };
      btnSaveSiteContent.textContent = "¡Guardado!";
      setTimeout(() => btnSaveSiteContent.textContent = "Guardar cambios", 1500);
    };
  }

  // Galery management
  const btnAddGaleria = document.getElementById("btnAddGaleria");
  if (btnAddGaleria) btnAddGaleria.onclick = openAddGaleriaModal;

  document.querySelectorAll("[data-delete-galeria]").forEach(btn=>{
    btn.onclick = async ()=>{
      if(confirm("¿Eliminar este archivo de la galería?")){
        const idx = parseInt(btn.dataset.deleteGaleria);
        const item = state.siteContent.galeria[idx];
        if (!item) return;
        btn.disabled = true;
        try {
          await deleteGalleryItem(item);
        } catch (error) {
          alert(error.message);
          btn.disabled = false;
          return;
        }
        if (window.__render) window.__render();
      }
    };
  });

  // Admin Trial Requests Panel
  const btnAdminTabPruebas = document.querySelector('[data-admintab="pruebas"]');
  if (btnAdminTabPruebas) {
    btnAdminTabPruebas.onclick = async () => {
      state.adminTab = 'pruebas';
      if (window.__render) window.__render();
      // Load trial requests for admin view
      loadAdminTrialRequests();
    };
  }

  const btnAdminTabInscripciones = document.querySelector('[data-admintab="inscripciones"]');
  if (btnAdminTabInscripciones) {
    btnAdminTabInscripciones.onclick = async () => {
      state.adminTab = 'inscripciones';
      if (window.__render) window.__render();
      await loadAdminRegistrationRequests();
    };
  }

  const btnAdminTabPortal = document.querySelector('[data-admintab="portal"]');
  if (btnAdminTabPortal) {
    btnAdminTabPortal.onclick = async () => { state.adminTab = 'portal'; if (window.__render) window.__render(); await loadParentAccounts(); };
  }
  const parentAccountForm = document.getElementById('parentAccountForm');
  if (parentAccountForm) parentAccountForm.onsubmit = async e => {
    e.preventDefault(); const value = Object.fromEntries(new FormData(parentAccountForm).entries());
    const result = await parentAdminRequest({ action: 'create', ...value });
    const message = document.getElementById('parentAccountMessage');
    if (result.success) { parentAccountForm.reset(); if (message) message.textContent = `Cuenta registrada. Habilita el primer acceso para generar el enlace.`; await loadParentAccounts(); }
    else if (message) message.textContent = result.error || 'No se pudo crear la cuenta.';
  };
  document.querySelectorAll('[data-parent-link]').forEach(btn => btn.onclick = async () => {
    const athleteId = document.querySelector(`[data-parent-athlete="${btn.dataset.parentLink}"]`)?.value;
    if (!athleteId) return alert('Selecciona un atleta.');
    const result = await parentAdminRequest({ action: 'link', id: btn.dataset.parentLink, athlete_id: athleteId, sede_id: state.currentSede?.id });
    if (!result.success) alert(result.error || 'No se pudo vincular.'); else await loadParentAccounts();
  });
  document.querySelectorAll('[data-parent-unlink]').forEach(btn => btn.onclick = async () => {
    const [id, athlete_id, sede_id] = btn.dataset.parentUnlink.split('|');
    if (!confirm('¿Desvincular este atleta del representante?')) return;
    const result = await parentAdminRequest({ action: 'unlink', id, athlete_id, sede_id });
    if (!result.success) alert(result.error || 'No se pudo desvincular.'); else await loadParentAccounts();
  });
  document.querySelectorAll('[data-parent-status]').forEach(btn => btn.onclick = async () => { const [id, status] = btn.dataset.parentStatus.split('|'); const result = await parentAdminRequest({ action: 'status', id, status }); if (!result.success) alert(result.error || 'No se pudo cambiar el estado.'); else await loadParentAccounts(); });
  document.querySelectorAll('[data-parent-enable]').forEach(btn => btn.onclick = async () => {
    btn.disabled = true;
    const result = await parentAdminRequest({ action: 'enable_first_access', id: btn.dataset.parentEnable });
    if (!result.success) {
      btn.disabled = false;
      alert(result.error || 'No se pudo habilitar el primer acceso.');
      return;
    }
    if (state.view !== 'admin' || state.adminTab !== 'portal') return;
    await loadParentAccounts();
    const panel = document.getElementById('parentAccessResult');
    const input = document.getElementById('parentAccessLink');
    if (!panel || !input) return;
    const url = new URL('/portal-padres', window.location.origin);
    url.hash = new URLSearchParams({ primer_acceso: result.activation_token });
    input.value = url.href;
    panel.hidden = false;
    input.focus();
    input.select();
    document.getElementById('copyParentAccess').onclick = async () => {
      input.select();
      try {
        await navigator.clipboard.writeText(input.value);
        document.getElementById('copyParentAccess').textContent = 'Enlace copiado';
      } catch {
        input.focus();
      }
    };
  });
  document.querySelectorAll('[data-registration-download]').forEach(button => button.onclick = async () => {
    const status = button.closest('.registration-details').querySelector('.registration-download-status');
    button.disabled = true;
    status.textContent = 'Descargando cédula…';
    try {
      const response = await fetch(button.dataset.registrationDownload, { credentials: 'same-origin' });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.error || 'No se pudo descargar la cédula.');
      }
      const filename = response.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/)?.[1];
      const file = await response.blob();
      if (!filename || !file.size || !['application/pdf', 'image/jpeg', 'image/png'].includes(file.type)) {
        throw new Error('El servidor no devolvió un archivo válido.');
      }
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
      status.textContent = 'Descarga iniciada.';
    } catch (error) {
      status.textContent = error.message || 'No se pudo descargar la cédula.';
    } finally {
      button.disabled = false;
    }
  });
  document.querySelectorAll('[data-registration-accept]').forEach(btn => btn.onclick = async () => {
    const category = btn.closest('.registration-card').querySelector('[data-registration-category]');
    if (!category.reportValidity()) return;
    if (!confirm('¿Aceptar la inscripción? Se creará el atleta y se vinculará al representante.')) return;
    btn.disabled = true;
    const result = await registrationAdminRequest({ action: 'accept', request_id: btn.dataset.registrationAccept, category: category.value });
    if (!result.success) {
      btn.disabled = false;
      alert(result.error || 'No se pudo aceptar la inscripción.');
      return;
    }
    const accessMessage = result.parent_status === 'activo'
      ? 'El atleta quedó vinculado al Portal de Padres.'
      : 'Revisa el estado del representante en Configuración → Portal de Padres.';
    const emailMessage = result.email_sent
      ? 'Se envió la confirmación al representante.'
      : 'No se pudo enviar la confirmación. Puedes compartir el acceso desde Configuración → Portal de Padres.';
    alert(`Inscripción aceptada. ${accessMessage} ${emailMessage}`);
    await Promise.all([loadData(), loadAdminRegistrationRequests()]);
  });
  document.querySelectorAll('[data-registration-decline]').forEach(btn => btn.onclick = async () => {
    if (!confirm('¿Declinar esta inscripción?')) return;
    const result = await registrationAdminRequest({ action: 'decline', request_id: btn.dataset.registrationDecline, reason: 'Declinada por administración' });
    if (!result.success) alert(result.error || 'No se pudo declinar la inscripción.'); else await loadAdminRegistrationRequests();
  });

  const parentLoginForm = document.getElementById('parentLoginForm');
  const parentActivationForm = document.getElementById('parentActivationForm');
  const loginView = document.getElementById('portalLoginView');
  const activationView = document.getElementById('parentActivationView');
  const dashboardView = document.getElementById('parentDashboardView');
  const showPortalMessage = (id, message) => { const el = document.getElementById(id); if (el) el.textContent = message; };
  let parentPortalPayload = null;
  const renderGallery = items => galleryGroups(items).map(([category, entries]) => `
    <section class="gallery-category"><h4>${escapeHtml(category)}</h4><div class="portal-gallery-grid">
      ${entries.map(({ item, index }) => `<figure class="portal-gallery-item">${item.tipo === 'video' ? galleryMedia(item) : `<button type="button" class="portal-gallery-open" data-gallery-photo="${index}" aria-label="Ampliar foto: ${escapeHtml(item.descripcion || category)}">${galleryMedia(item)}</button>`}<figcaption>${escapeHtml(item.descripcion || (item.tipo === 'video' ? 'Video' : 'Foto'))}<small>${escapeHtml(item.fecha || '')}</small></figcaption></figure>`).join('')}
    </div></section>`).join('') || '<p class="portal-empty">Todavía no hay fotos ni videos publicados.</p>';
  const formatPortalDate = (value) => value ? new Date(`${value}T12:00:00`).toLocaleDateString('es-PA', { day: '2-digit', month: 'long', year: 'numeric' }) : 'No registrada';
  const renderParentAthlete = (athlete) => {
    const fullName = `${athlete.nombre || ''} ${athlete.apellido || ''}`.trim() || 'Atleta';
    if (athlete.becado) athlete = { ...athlete, matricula: { ...(athlete.matricula || {}), estado: 'Becado', monto: 0 } };
    const esc = value => escapeHtml(value === null || value === undefined ? '' : String(value));
    const payments = athlete.becado ? [['Becado', { estado: 'Becado', monto: 0 }]] : (athlete.mensualidades && typeof athlete.mensualidades === 'object' ? Object.entries(athlete.mensualidades) : []);
    const training = Object.entries(athlete.asistenciaEntrenamiento || {}).map(([key, value]) => ({
      date: key.split("|")[0], label: value?.tipo || "Entrenamiento", status: value?.estado || value
    }));
    const games = gameAttendanceHistory(athlete, parentPortalPayload?.torneos || []);
    const attendance = [...training, ...games].sort((a, b) => b.date.localeCompare(a.date));
    const present = attendance.filter(({ status }) => ['presente', 'asistio', 'asistió'].includes(String(status).toLowerCase())).length;
    const absences = attendance.filter(({ status }) => ['ausente', 'no_asistio', 'no asistió'].includes(String(status).toLowerCase())).length;
    const tournaments = Array.isArray(athlete.torneos) ? athlete.torneos : [];
    const torneos = (parentPortalPayload?.torneos || []).map(torneo => ({ ...torneo, monto: athlete.pagosTorneos?.[torneo.id]?.monto ?? torneo.monto }));
    const legacyStats = athlete.statsGenerales || {};
    const tournamentTotals = tournaments.reduce((total, entry) => { const torneo = torneos.find(t => t.id === entry.torneoId); const item = torneo ? tournamentStats(athlete, torneo) : athlete.estadisticas?.[entry.torneoId] || {}; total.partidosJugados += Number(item.partidosJugados || 0); total.goles += Number(item.goles || 0); total.asistencias += Number(item.asistencias || 0); total.tarjetasAmarillas += Number(item.tarjetasAmarillas || 0); total.tarjetasRojas += Number(item.tarjetasRojas || 0); return total; }, { partidosJugados: 0, goles: 0, asistencias: 0, tarjetasAmarillas: 0, tarjetasRojas: 0 });
    const hasTournamentStats = tournaments.some(entry => athlete.estadisticas?.[entry.torneoId] || torneos.some(t => t.id === entry.torneoId && tournamentStats(athlete, t).partidosJugados > 0));
    const stats = hasTournamentStats ? { ...tournamentTotals, entrenamientosAsistidos: legacyStats.entrenamientosAsistidos || 0, entrenamientosTotales: legacyStats.entrenamientosTotales || 0 } : legacyStats;
    const attendanceRows = attendance.map(({ date, label, status }) => `<tr><td>${esc(date)}</td><td>${esc(label)}</td><td><span class="portal-status ${String(status).toLowerCase().includes('aus') ? 'negative' : ''}">${esc(status || 'Sin registro')}</span></td></tr>`).join('') || '<tr><td colspan="3">No hay asistencias registradas.</td></tr>';
    const tournamentRows = tournaments.filter(entry => !entry.invitado).map(entry => { const torneo = torneos.find(item => String(item.id) === String(entry.torneoId)); const tournamentStats = athlete.estadisticas?.[entry.torneoId] || {}; return `<tr><td>${esc(torneo?.nombre || entry.torneoId || 'Torneo')}</td><td>${esc(torneo?.fecha || entry.fecha || '—')}</td><td>${esc(athlete.becado ? 'Becado' : torneo?.monto == null ? '—' : `$${torneo.monto}`)}</td><td>${esc(`${tournamentStats.goles || 0} goles · ${tournamentStats.asistencias || 0} asistencias`)}</td></tr>`; }).join('') || '<tr><td colspan="4">No participa en torneos registrados.</td></tr>';
    const evaluationRows = renderParentEvaluations(athlete);
    const monthlyRows = payments.map(([month, payment]) => `<tr><td>${esc(month)}</td><td>${esc(payment?.monto ? `$${payment.monto}` : '—')}</td><td><span class="portal-status ${payment?.estado === 'pagado' ? '' : 'negative'}">${esc(payment?.estado || 'pendiente')}</span></td><td>${esc(payment?.fecha || '—')}</td></tr>`).join('') || '<tr><td colspan="4">No hay mensualidades registradas.</td></tr>';
    const uniformRows = renderUniformPayments(athlete);
    return `<div class="portal-athlete-hero"><div class="portal-athlete-avatar large athlete-photo-frame">${athletePhoto(athlete, athlete.sede_id)}</div><div><span class="portal-eyebrow">Perfil del atleta · ${esc(athlete.sede_id === 'sed_brisas' ? 'Brisas' : 'Panamá Viejo')}</span><h2>${esc(fullName)}</h2><p>${esc(athlete.categoria || 'Categoría no registrada')}</p></div><span class="portal-readonly">Solo consulta</span></div><div class="portal-metric-grid"><article><strong>${esc(athlete.categoria || '—')}</strong><span>Categoría</span></article><article><strong>${esc(athlete.edad || '—')}</strong><span>Edad</span></article><article><strong>${present}</strong><span>Asistencias</span></article><article><strong>${tournaments.length}</strong><span>Torneos</span></article></div><section class="portal-info-section"><h3>Información del atleta</h3><div class="portal-info-grid"><article class="portal-info-card"><dl><div><dt>Fecha de nacimiento</dt><dd>${esc(formatPortalDate(athlete.fechaNacimiento))}</dd></div><div><dt>Ingreso a la academia</dt><dd>${esc(formatPortalDate(athlete.fechaIngreso))}</dd></div><div><dt>Representante registrado</dt><dd>${esc(athlete.representante || 'No registrada')}</dd></div><div><dt>Teléfono de contacto</dt><dd>${esc(athlete.telefono || 'No registrado')}</dd></div><div><dt>Dirección</dt><dd>${esc(athlete.direccion || 'No registrada')}</dd></div></dl></article><article class="portal-info-card"><h3>Estadísticas generales</h3><div class="portal-stat-list"><span>Partidos <b>${stats.partidosJugados || 0}</b></span><span>Goles <b>${stats.goles || 0}</b></span><span>Asistencias <b>${stats.asistencias || 0}</b></span><span>Entrenamientos <b>${stats.entrenamientosAsistidos || 0}/${stats.entrenamientosTotales || 0}</b></span><span>Tarjetas <b>${stats.tarjetasAmarillas || 0} amarillas · ${stats.tarjetasRojas || 0} rojas</b></span></div></article></div>${athlete.observaciones ? `<p class="portal-observation"><strong>Observaciones:</strong> ${esc(athlete.observaciones)}</p>` : ''}</section>${renderParentUpcomingGames(athlete, torneos)}<section class="portal-info-section"><h3>Asistencias</h3><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Fecha</th><th>Actividad</th><th>Estado</th></tr></thead><tbody>${attendanceRows}</tbody></table></div></section><section class="portal-info-section"><h3>Calendario de juegos y resultados</h3>${renderParentGameCalendar(athlete, torneos)}</section><section class="portal-info-section"><h3>Mensualidades y matrícula</h3><div class="portal-payment-highlight"><span>Matrícula</span><strong>${esc(athlete.matricula?.monto ? `$${athlete.matricula.monto}` : '—')}</strong><b class="portal-status ${athlete.matricula?.estado === 'pagado' ? '' : 'negative'}">${esc(athlete.matricula?.estado || 'No registrada')}</b></div><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Mes</th><th>Monto</th><th>Estado</th><th>Fecha</th></tr></thead><tbody>${monthlyRows}</tbody></table></div></section><section class="portal-info-section"><h3>Pagos de torneos</h3><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Torneo</th><th>Fecha</th><th>Monto</th><th>Estadísticas</th></tr></thead><tbody>${tournamentRows}</tbody></table></div></section><section class="portal-info-section"><h3>Pagos de uniformes</h3><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Concepto</th><th>Monto</th><th>Estado</th><th>Fecha</th></tr></thead><tbody>${uniformRows}</tbody></table></div></section><section class="portal-info-section"><h3>Evaluación mensual del atleta</h3><div class="portal-evaluations">${evaluationRows}</div></section><div class="portal-readonly-note">${ic.shield} Esta información es de consulta. Los pagos, la asistencia, las estadísticas, las evaluaciones y la galería son administrados por el personal del club.</div>`;
  };
  const renderParentDashboard = (payload) => {
    if (!dashboardView) return;
    parentPortalPayload = payload;
    loginView.style.display = 'none'; activationView.style.display = 'none'; dashboardView.style.display = 'block';
    dashboardView.classList.add('portal-is-open');
    const parentSidebar = dashboardView.querySelector('.portal-sidebar');
    const parentNav = dashboardView.querySelector('.portal-nav');
    if (parentSidebar && parentNav && !document.getElementById('parentMenuToggle')) {
      parentNav.id = 'parentPortalNav';
      parentNav.setAttribute('aria-label', 'Secciones del Portal de Padres');
      parentSidebar.insertAdjacentHTML('beforeend', `<button type="button" id="parentMenuToggle" class="portal-menu-toggle" aria-expanded="false" aria-controls="parentPortalNav"><span data-current-portal-section>Mi ficha</span><span aria-hidden="true">${ic.chevronDown}</span></button>`);
    }
    document.getElementById('parentWelcome').textContent = `Hola, ${payload.parent.full_name}`;
    const homeRepresentative = document.getElementById('parentHomeRepresentative');
    if (homeRepresentative) homeRepresentative.innerHTML = `<div class="portal-home-rep-copy"><span class="portal-eyebrow">Datos del representante</span><h2>${escapeHtml(payload.parent.full_name || 'Representante')}</h2><p>${escapeHtml(payload.parent.email || '')}</p><span class="portal-home-rep-count">${payload.athletes.length} atleta${payload.athletes.length === 1 ? '' : 's'} vinculado${payload.athletes.length === 1 ? '' : 's'}</span></div>`;
    const selector = document.getElementById('parentAthleteSelector');
    selector.innerHTML = payload.athletes.map((a, index) => `<option value="${index}">${escapeHtml(`${a.nombre || ''} ${a.apellido || ''}`.trim())} · ${escapeHtml(a.categoria || 'Sin categoría')}</option>`).join('');
    const panel = document.getElementById('parentAthletePanel');
    const wireParentMenu = athlete => {
      const menuToggle = document.getElementById('parentMenuToggle');
      const parentNav = document.getElementById('parentPortalNav');
      const setMenuOpen = open => {
        parentSidebar?.classList.toggle('menu-open', open);
        menuToggle?.setAttribute('aria-expanded', String(open));
      };
      panel.insertAdjacentHTML('beforeend', '<section class="portal-info-section" data-parent-gallery><h3>Galería de la sede</h3><div data-gallery-content></div><p role="status"></p></section>');
      const gallery = panel.querySelector('[data-parent-gallery]');
      const grid = gallery.querySelector('[data-gallery-content]');
      const status = gallery.querySelector('[role="status"]');
      gallery.insertAdjacentHTML('beforeend', `<dialog class="portal-photo-viewer" aria-label="Visor de fotos">
        <div class="portal-photo-frame">
          <button type="button" class="portal-photo-close" aria-label="Cerrar visor" autofocus>×</button>
          <button type="button" class="portal-photo-previous" aria-label="Foto anterior">‹</button>
          <img alt="">
          <button type="button" class="portal-photo-next" aria-label="Foto siguiente">›</button>
          <p class="portal-photo-caption" aria-live="polite"></p>
        </div>
      </dialog>`);
      const viewer = gallery.querySelector('dialog');
      const photo = viewer.querySelector('img');
      const caption = viewer.querySelector('.portal-photo-caption');
      const previous = viewer.querySelector('.portal-photo-previous');
      const next = viewer.querySelector('.portal-photo-next');
      let photos = [];
      let currentPhoto = 0;
      const showPhoto = position => {
        if (!photos.length) return;
        currentPhoto = (position + photos.length) % photos.length;
        const { item } = photos[currentPhoto];
        photo.src = item.url;
        photo.alt = item.descripcion || item.categoria || 'Foto de la galería';
        caption.textContent = [item.descripcion, `${currentPhoto + 1} de ${photos.length}`].filter(Boolean).join(' · ');
        previous.disabled = next.disabled = photos.length < 2;
      };
      previous.onclick = () => showPhoto(currentPhoto - 1);
      next.onclick = () => showPhoto(currentPhoto + 1);
      viewer.querySelector('.portal-photo-close').onclick = () => viewer.close();
      viewer.addEventListener('click', event => { if (event.target === viewer) viewer.close(); });
      viewer.addEventListener('keydown', event => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        showPhoto(currentPhoto + (event.key === 'ArrowLeft' ? -1 : 1));
      });
      grid.addEventListener('click', event => {
        const button = event.target.closest('[data-gallery-photo]');
        if (!button) return;
        const position = photos.findIndex(entry => entry.index === Number(button.dataset.galleryPhoto));
        if (position < 0) return;
        showPhoto(position);
        viewer.showModal();
      });
      grid.addEventListener('error', event => {
        if (event.target.matches('img, video')) event.target.replaceWith(document.createTextNode('Archivo no disponible'));
      }, true);
      let galleryRequest = 0;
      const refreshGallery = async () => {
        if (!athlete?.sede_id) {
          status.textContent = 'Selecciona un atleta vinculado para ver su galería.';
          return;
        }
        const request = ++galleryRequest;
        status.textContent = 'Cargando galería…';
        try {
          const params = new URLSearchParams({ key: 'portal_gallery', sede_id: athlete.sede_id });
          const response = await fetch(`/api/data?${params}`, { cache: 'no-store' });
          if (!response.ok) throw new Error();
          const images = await response.json();
          if (request !== galleryRequest || !gallery.isConnected) return;
          photos = galleryGroups(images).flatMap(([, entries]) => entries.filter(({ item }) => item.tipo !== 'video' && item.url));
          grid.innerHTML = renderGallery(images);
          status.textContent = '';
        } catch {
          if (request === galleryRequest) status.textContent = 'No se pudo actualizar la galería. Vuelve a abrirla para reintentar.';
        }
      };
      const sections = [...panel.querySelectorAll('.portal-info-section')];
      const findSection = (label) => sections.find(section => section.querySelector('h3')?.textContent.toLowerCase().includes(label));
      const hero = panel.querySelector('.portal-athlete-hero');
      const metrics = panel.querySelector('.portal-metric-grid');
      const targets = { ficha: [findSection('información del atleta'), panel.querySelector('[data-parent-upcoming-games]')], asistencia: findSection('asistencias'), pagos: sections.filter(section => ['mensualidades', 'pagos de torneos', 'pagos de uniformes'].some(label => section.querySelector('h3')?.textContent.toLowerCase().includes(label))), torneos: findSection('calendario de juegos'), evaluaciones: findSection('evaluación mensual'), galeria: findSection('galería') };
      const tournamentSelect = panel.querySelector("#parentTournamentSelect");
      if (tournamentSelect) tournamentSelect.onchange = () => {
        panel.querySelectorAll("[data-parent-tournament]").forEach(section => {
          section.hidden = section.dataset.parentTournament !== tournamentSelect.value;
        });
      };
      const activateSection = sectionName => {
        const showProfile = sectionName === 'ficha';
        if (homeRepresentative) homeRepresentative.style.display = showProfile ? '' : 'none';
        if (hero) hero.style.display = showProfile ? '' : 'none';
        if (metrics) metrics.style.display = showProfile ? '' : 'none';
        sections.forEach(section => { section.style.display = 'none'; });
        const target = targets[sectionName];
        const selected = Array.isArray(target) ? target : [target];
        selected.filter(Boolean).forEach(section => { section.style.display = ''; });
        if (sectionName === 'galeria') void refreshGallery();
        parentNav?.querySelectorAll('[data-portal-section]').forEach(item => {
          const active = item.dataset.portalSection === sectionName;
          item.classList.toggle('active', active);
          if (active) item.setAttribute('aria-current', 'true');
          else item.removeAttribute('aria-current');
          if (active && menuToggle) menuToggle.querySelector('[data-current-portal-section]').textContent = item.textContent.trim();
        });
        setMenuOpen(false);
      };
      parentNav?.querySelectorAll('[data-portal-section]').forEach(button => { button.onclick = () => {
        activateSection(button.dataset.portalSection);
        menuToggle?.focus({ preventScroll: true });
        dashboardView.scrollIntoView({ block: 'start' });
      }; });
      if (menuToggle && parentNav) {
        menuToggle.onclick = () => setMenuOpen(menuToggle.getAttribute('aria-expanded') !== 'true');
        parentSidebar.onkeydown = event => {
          if (event.key !== 'Escape' || menuToggle.getAttribute('aria-expanded') !== 'true') return;
          setMenuOpen(false);
          menuToggle.focus();
        };
        dashboardView.onclick = event => {
          if (!parentSidebar.contains(event.target)) setMenuOpen(false);
        };
      }
      activateSection('ficha');
    };
    const showAthlete = athlete => { panel.innerHTML = athlete ? renderParentAthlete(athlete) : '<p class="portal-empty">No hay atletas vinculados a esta cuenta. Contacta a la administración.</p>'; wireParentMenu(athlete); };
    showAthlete(payload.athletes[0]);
    selector.onchange = () => showAthlete(parentPortalPayload.athletes[Number(selector.value)]);
  };
  if (parentLoginForm) parentLoginForm.onsubmit = async (e) => {
    e.preventDefault(); const data = Object.fromEntries(new FormData(parentLoginForm).entries());
    try { const res = await fetch('/api/data', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ key: 'portal', action: 'login', ...data }) }); const result = await res.json(); if (!res.ok) throw new Error(result.error); renderParentDashboard(result); } catch (err) { showPortalMessage('parentLoginMessage', err.message || 'No se pudo iniciar sesión.'); }
  };
  let activationToken = parentActivationForm
    ? new URLSearchParams(window.location.hash.slice(1)).get('primer_acceso')
    : null;
  const showActivation = () => {
    loginView.style.display = 'none';
    activationView.style.display = 'block';
    parentActivationForm.style.display = activationToken ? '' : 'none';
  };
  if (activationToken) showActivation();
  if (parentActivationForm) parentActivationForm.onsubmit = async (e) => {
    e.preventDefault(); const data = Object.fromEntries(new FormData(parentActivationForm).entries());
    try {
      const res = await fetch('/api/data', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: 'portal', action: 'activate', activation_code: activationToken, ...data })
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error);
      parentActivationForm.reset();
      activationToken = null;
      window.history.replaceState({}, '', '/portal-padres');
      activationView.style.display = 'none';
      loginView.style.display = 'block';
      parentLoginForm.elements.email.value = data.email;
      showPortalMessage('parentLoginMessage', result.message);
      parentLoginForm.elements.password.focus();
    } catch (err) {
      showPortalMessage('parentActivationMessage', err.message || 'No se pudo activar la cuenta.');
    }
  };
  document.getElementById('showParentActivation')?.addEventListener('click', showActivation);
  document.getElementById('showParentLogin')?.addEventListener('click', () => { activationView.style.display = 'none'; loginView.style.display = 'block'; });
  document.getElementById('parentLogout')?.addEventListener('click', async () => { await fetch('/api/data', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ key: 'portal', action: 'logout' }) }); window.location.reload(); });
}

async function parentAdminRequest(body) {
  try { const res = await fetch('/api/data', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: 'parent_admin', ...body }) }); return await res.json(); }
  catch (err) { return { success: false, error: err.message }; }
}

async function registrationAdminRequest(body) {
  try { const res = await fetch('/api/data', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ key: 'registration_admin', ...body }) }); return await res.json(); }
  catch (err) { return { success: false, error: err.message }; }
}

async function loadParentAccounts() {
  try { const res = await fetch('/api/data?key=parent_admin'); state.parentAccounts = await res.json(); if (!Array.isArray(state.parentAccounts)) state.parentAccounts = []; if (window.__render) window.__render(); }
  catch (err) { console.error('Error loading parent accounts:', err); }
}

async function loadAdminRegistrationRequests() {
  try {
    const sedeId = state.currentSede?.id;
    const res = await fetch(`/api/data?key=registration_requests&sede_id=${encodeURIComponent(sedeId || '')}`);
    const requests = await res.json();
    state.adminRegistrationRequests = Array.isArray(requests) ? requests : [];
    if (window.__render) window.__render();
  } catch (err) {
    console.error('Error loading registration requests:', err);
  }
}

async function loadAdminTrialRequests() {
  try {
    const sedeId = state.currentSede?.id;
    const filters = state.trialFilters || {};
    const params = new URLSearchParams({ key: 'trial_requests' });
    if (sedeId) params.set('sede_id', sedeId);
    if (filters.status) params.set('status', filters.status);
    if (filters.date) { params.set('date_from', filters.date); params.set('date_to', filters.date); }
    if (filters.date_from) params.set('date_from', filters.date_from);
    if (filters.date_to) params.set('date_to', filters.date_to);
    const res = await fetch(`/api/data?${params}`);
    const requests = await res.json();
    const search = String(filters.search || '').trim().toLowerCase();
    state.adminTrialRequests = (Array.isArray(requests) ? requests : []).filter(r => {
      const haystack = [r.athlete_name, r.representative_name, r.phone].join(' ').toLowerCase();
      return (!search || haystack.includes(search)) && (!filters.category || String(r.category || '').toUpperCase() === filters.category);
    });
    if (window.__render) window.__render();
  } catch (err) {
    console.error('Error loading trial requests:', err);
  }
}

// Admin Trial Requests Event Handlers
document.addEventListener('click', async (e) => {
  const editTrialBtn = e.target.closest('[data-trial-edit]');
  if (editTrialBtn) {
    e.preventDefault();
    const request = (state.adminTrialRequests || []).find(item => String(item.id) === String(editTrialBtn.dataset.trialEdit));
    if (request) openTrialEditModal(request);
    return;
  }

  const deleteTrialBtn = e.target.closest('[data-trial-delete]');
  if (deleteTrialBtn) {
    e.preventDefault();
    const request = (state.adminTrialRequests || []).find(item => String(item.id) === String(deleteTrialBtn.dataset.trialDelete));
    if (!request || !confirm(`¿Eliminar el registro de ${request.athlete_name || 'este atleta'}? Esta acción no se puede deshacer.`)) return;
    try {
      const res = await fetch('/api/data', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: 'trial_requests', itemId: request.id, sede_id: state.currentSede?.id }) });
      const result = await res.json();
      if (!res.ok || !result.success) throw new Error(result.error || 'No se pudo eliminar');
      await loadAdminTrialRequests();
    } catch (err) {
      console.error('Error deleting trial request:', err);
      alert('No se pudo eliminar el registro. Intenta nuevamente.');
    }
    return;
  }

  // Trial request status changes
  const statusBtn = e.target.closest('[data-trial-status]');
  if (statusBtn) {
    e.preventDefault();
    const [itemId, newStatus] = statusBtn.dataset.trialStatus.split('|');
    if (itemId && newStatus) {
      try {
        const res = await fetch('/api/data', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key: 'trial_requests', itemId, sede_id: state.currentSede?.id, updates: { status: newStatus } })
        });
        const result = await res.json();
        if (result.success) {
          loadAdminTrialRequests();
        }
      } catch (err) {
        console.error('Error updating trial request:', err);
      }
    }
    return;
  }

  // Export trial requests to CSV
  const exportBtn = document.getElementById('btnExportPruebas');
  if (e.target.closest('#btnExportPruebas')) {
    e.preventDefault();
    const requests = state.adminTrialRequests || [];
    if (requests.length === 0) {
      alert('No hay solicitudes para exportar');
      return;
    }
    
    const headers = ['Código', 'Atleta', 'Edad', 'Categoría', 'Fecha', 'Hora', 'Representante', 'Teléfono', 'Email', 'Sede', 'Estado', 'Observaciones', 'Fecha Solicitud'];
    const rows = state.adminTrialRequests.map(r => {
      const sede = state.sedes.find(s => s.id === r.sede_id);
      const sedeName = sede ? sede.nombre : 'Desconocida';
      const date = new Date(`${r.test_date || r.preferred_date}T12:00:00`).toLocaleDateString('es-ES');
      const timeLabel = r.test_time || r.preferred_time_slot;
      const category = r.category || r.age_category;
      const createdDate = new Date(r.created_at).toLocaleDateString('es-ES');
      return [r.registration_code || r.id, r.athlete_name, r.athlete_age || '', category, date, timeLabel, r.representative_name, r.phone, r.email, sedeName, r.status, r.notes || '', createdDate]
        .map(v => `"${String(v).replace(/"/g, '""')}"`).join(',');
    });
    
    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `solicitudes_pruebas_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    return;
  }

  // Filter trial requests
  if (e.target.closest('#btnSearchPruebas')) {
    state.trialFilters = {
      search: document.getElementById('filterSearch')?.value || '',
      category: document.getElementById('filterCategory')?.value || '',
      status: document.getElementById('filterStatus')?.value || '',
      date: document.getElementById('filterDate')?.value || '',
      date_from: document.getElementById('filterDateFrom')?.value || '',
      date_to: document.getElementById('filterDateTo')?.value || ''
    };
    loadAdminTrialRequests();
  }
  if (e.target.closest('#btnClearPruebas')) {
    state.trialFilters = { search: '', category: '', status: '', date: '', date_from: '', date_to: '' };
    loadAdminTrialRequests();
  }
});

function openTrialEditModal(request) {
  document.getElementById('trialEditModal')?.remove();
  const date = request.test_date || request.preferred_date || '';
  const time = request.test_time || request.preferred_time_slot || '17:00';
  const category = String(request.category || '').toUpperCase();
  const modal = document.createElement('div');
  modal.id = 'trialEditModal';
  modal.className = 'modal-overlay';
  modal.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="trialEditTitle">
    <button type="button" class="modal-close" id="closeTrialEdit" aria-label="Cerrar">${ic.x}</button>
    <div class="modal-header"><h2 id="trialEditTitle">${ic.pencil} Editar práctica de prueba</h2><p class="modal-subtitle">Código: ${escapeHtml(request.registration_code || request.id)}</p></div>
    <form id="trialEditForm" class="modal-body">
      <div class="form-row"><div class="form-group"><label>Atleta *</label><input name="athlete_name" required value="${escapeHtml(request.athlete_name || '')}"></div><div class="form-group"><label>Edad *</label><input name="athlete_age" type="number" min="3" max="${MAX_TRIAL_AGE}" required value="${escapeHtml(request.athlete_age || '')}"></div></div>
      <div class="form-group"><label>Representante *</label><input name="representative_name" required value="${escapeHtml(request.representative_name || '')}"></div>
      <div class="form-row"><div class="form-group"><label>Categoría *</label><select name="category" required>${CATEGORIES.map(item => `<option value="${item}" ${item === category ? 'selected' : ''}>${item}</option>`).join('')}</select></div><div class="form-group"><label>Fecha *</label><input name="test_date" type="date" required value="${escapeHtml(String(date).slice(0,10))}"></div></div>
      <div class="form-row"><div class="form-group"><label>Horario *</label><select name="test_time" required><option value="16:30" ${time === '16:30' ? 'selected' : ''}>4:30 PM</option><option value="17:00" ${time !== '16:30' ? 'selected' : ''}>5:00 PM</option></select></div><div class="form-group"><label>Teléfono *</label><input name="phone" required value="${escapeHtml(request.phone || '')}"></div></div>
      <div class="form-group"><label>Correo *</label><input name="email" type="email" required value="${escapeHtml(request.email || '')}"></div>
      <div class="form-group"><label>Observaciones</label><textarea name="notes" rows="3">${escapeHtml(request.notes || '')}</textarea></div>
      <div class="modal-actions"><button type="button" class="btn-outline" id="cancelTrialEdit">Cancelar</button><button type="submit" class="btn-primary">${ic.check} Guardar cambios</button></div>
    </form>
  </div>`;
  document.body.appendChild(modal);
  const close = () => modal.remove();
  modal.querySelector('#closeTrialEdit').onclick = close;
  modal.querySelector('#cancelTrialEdit').onclick = close;
  modal.onclick = event => { if (event.target === modal) close(); };
  modal.querySelector('#trialEditForm').onsubmit = async event => {
    event.preventDefault();
    const formData = new FormData(event.target);
    const updates = Object.fromEntries(formData.entries());
    updates.athlete_age = Number(updates.athlete_age);
    try {
      const res = await fetch('/api/data', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: 'trial_requests', itemId: request.id, sede_id: state.currentSede?.id, updates }) });
      const result = await res.json();
      if (!res.ok || !result.success) throw new Error(result.error || 'No se pudo actualizar');
      close();
      await loadAdminTrialRequests();
    } catch (err) {
      alert(err.message || 'No se pudo actualizar el registro.');
    }
  };
}
