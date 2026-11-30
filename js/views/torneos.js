import { tournamentStats } from "../tournament-stats.js";
import { state } from "../state.js";
import { ic } from "../icons.js";
import { escapeHtml, computeTorneoTeamStats, matchesStaffYear } from "../utils.js";
import { statPill, badge } from "../render-helpers.js";
import { compareGameSchedule, formatGameDate, gameAttendanceKey } from "../game-attendance.js";

export function renderTorneos(){
  const torneos = state.torneos.filter(t => matchesStaffYear(t.fecha || t.anio || t.year, state.staffYear));
  const selected = torneos.find(t => t.id === state.torneoId);
  const options = torneos.map(t => `<option value="${escapeHtml(t.id)}" ${t === selected ? "selected" : ""}>${escapeHtml(t.nombre)} · ${escapeHtml(t.categoria || "General")}</option>`).join("");
  const cards = torneos.map(t=>{
    const inscritos = state.athletes.filter(a=>a.torneos.some(at=>at.torneoId===t.id));
    const team = computeTorneoTeamStats(t, state.staffYear);
    const totalJuegos = (t.juegos||[]).length;
    return `<button class="torneo-card tor-btn" data-torcard="${escapeHtml(t.id)}">
      <div class="head">
        <div>
          <div class="tname dia-title">${escapeHtml(t.nombre)}</div>
          <div class="tmeta"><span>${ic.cal} ${escapeHtml(t.fecha)}</span><span>Categoría ${escapeHtml(t.categoria)}</span></div>
        </div>
        ${badge(inscritos.length+" inscritos", inscritos.length?"good":"bad")}
      </div>
      <div class="stats-row" style="margin:0 0 8px;">
        ${statPill(ic.activity,"Partidos",team.partidos,"var(--pitch)")}
        ${statPill(ic.check,"Ganados",team.ganados,"var(--green)")}
        ${statPill(ic.clipboard,"Empatados",team.empatados,"var(--orange)")}
        ${statPill(ic.x,"Perdidos",team.perdidos,"var(--red)")}
      </div>
      <div class="tor-team-line">${ic.trophy} Goles a favor: ${escapeHtml(team.gf)} · ${ic.alert} En contra: ${escapeHtml(team.gc)} · ${ic.cal2} Juegos: ${totalJuegos}</div>
    </button>`;
  }).join("");

  return `
    <div class="toolbar">
      <h1 class="page-title dia-title" style="margin:0;">Torneos</h1>
    </div>
    <section class="section tournament-calendar" aria-labelledby="tournamentCalendarTitle">
      <div class="tournament-calendar-head">
        <h2 class="dia-title" id="tournamentCalendarTitle">Calendario de juegos</h2>
        ${selected ? `<button type="button" class="btn-primary" id="btnAddJuego">${ic.plus} Agregar juego</button>` : ""}
      </div>
      <div class="reg-field tournament-calendar-select">
        <label for="calendarTournament">Torneo</label>
        <select id="calendarTournament" ${torneos.length ? "" : "disabled"}>
          <option value="">${torneos.length ? "Selecciona un torneo" : "No hay torneos para este año"}</option>
          ${options}
        </select>
      </div>
      ${selected ? renderCalendarGames(selected) : `<p class="empty-msg">${torneos.length ? "Selecciona un torneo para ver sus juegos y agregar fechas." : "Crea un torneo en Administración para empezar su calendario."}</p>`}
    </section>
    ${cards ? '<h2 class="dia-title tournament-list-title">Torneos registrados</h2>' : ''}
    ${cards || '<p class="empty-msg">No hay torneos registrados para este año.</p>'}
  `;
}

function renderCalendarGames(t, { showDelete = false } = {}){
  return [...(t.juegos || [])].sort(compareGameSchedule).map(j=>{
    const marcador = j.estado==="jugado" ? `<span class="juego-marcador">${escapeHtml(j.marcadorF)} - ${escapeHtml(j.marcadorC)}</span>` : badge("Por jugar","warn");
    return `<div class="juego-row">
      <div class="juego-info">
        <div class="juego-rival">${ic.shield} vs ${escapeHtml(j.rival)}</div>
        <div class="juego-meta">
          <span>${ic.cal} ${escapeHtml(formatGameDate(j.fecha))} · ${escapeHtml(j.hora || "Hora por confirmar")}</span>
          <span>Categoría ${escapeHtml(j.categoria || t.categoria || "por confirmar")}</span>
          <span>${escapeHtml(j.cancha || "Cancha por confirmar")}</span>
        </div>
      </div>
      ${marcador}
      <div class="juego-actions">
        <button class="btn-outline" data-game-attendance="${escapeHtml(gameAttendanceKey(t.id, j.id))}">${ic.clipboard} Asistencia</button>
        <button class="btn-outline" data-juego-stats="${escapeHtml(j.id)}">${ic.activity} Estadísticas</button>
        <button class="btn-icon" data-edit-juego="${escapeHtml(j.id)}" title="Editar juego">${ic.pencil}</button>
        ${showDelete ? `<button class="btn-icon red" data-del-juego="${escapeHtml(j.id)}" title="Eliminar juego">${ic.x}</button>` : ""}
      </div>
    </div>`;
  }).join("") || '<p class="empty-msg">Aún no hay juegos registrados. Agrega el primer juego con el botón superior.</p>';
}

export function renderTorneoDetail(){
  const t = state.torneos.find(x=>x.id===state.torneoId);
  if(!t) return `<p>Torneo no encontrado.</p>`;
  const inscritos = state.athletes.filter(a=>a.torneos.some(at=>at.torneoId===t.id));
  const team = computeTorneoTeamStats(t, state.staffYear);

  window.__torneoDetailData = { ganados: team.ganados, empatados: team.empatados, perdidos: team.perdidos, gf: team.gf, gc: team.gc };

  const statRows = inscritos.map(a=>{
    const st = tournamentStats(a, t);
    return `<tr>
      <td style="font-weight:600;">${escapeHtml(a.nombre)} ${escapeHtml(a.apellido)}</td>
      <td style="text-align:center;">${st.partidosJugados||0}</td>
      <td style="text-align:center;font-weight:700;">${st.goles||0}</td>
      <td style="text-align:center;">${st.asistencias||0}</td>
      <td style="text-align:center;color:var(--orange);">${st.tarjetasAmarillas||0}</td>
      <td style="text-align:center;color:var(--red);">${st.tarjetasRojas||0}</td>
    </tr>`;
  }).join("");

  return `
    <button class="back-btn" id="btnBackTorneo">${ic.back} Volver a torneos</button>
    <div class="profile-head">
      <div>
        <h1 class="dia-title">${escapeHtml(t.nombre)}</h1>
        <div class="badges-row">
          ${badge(t.categoria,"neutral")}${badge(t.fecha,"neutral")}
          <button class="btn-outline" data-torstats="${escapeHtml(t.id)}">${ic.activity} Stats del torneo</button>
        </div>
        ${t.descripcion ? `<p class="page-sub" style="margin:8px 0 0;">${escapeHtml(t.descripcion)}</p>` : ""}
      </div>
    </div>

    <div class="stats-row">
      ${statPill(ic.activity,"Partidos jugados",team.partidos,"var(--pitch)")}
      ${statPill(ic.check,"Ganados",team.ganados,"var(--green)")}
      ${statPill(ic.clipboard,"Empatados",team.empatados,"var(--orange)")}
      ${statPill(ic.x,"Perdidos",team.perdidos,"var(--red)")}
    </div>
    <div class="stats-row" style="margin-top:-8px;">
      ${statPill(ic.trophy,"Goles a favor",team.gf,"var(--pitch)")}
      ${statPill(ic.alert,"Goles en contra",team.gc,"var(--red)")}
    </div>

    <div class="section"><h3 class="dia-title">Gráficos del equipo</h3>
      <div class="charts-row">
        <div class="chart-card small"><h4>Ganados / Empatados / Perdidos</h4><div class="chart-wrap short"><canvas id="chartTorneoResultados"></canvas></div></div>
        <div class="chart-card small"><h4>Goles a favor vs en contra</h4><div class="chart-wrap short"><canvas id="chartTorneoGoals"></canvas></div></div>
      </div>
    </div>

    <div class="section">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px;">
        <h3 class="dia-title" style="margin:0;">Calendario de juegos</h3>
        <button class="btn-primary" id="btnAddJuego">${ic.plus} Agregar juego</button>
      </div>
      ${renderCalendarGames(t, { showDelete: true })}
    </div>


    <div class="section">
      <h3 class="dia-title">Estadísticas personales — ${escapeHtml(t.nombre)}</h3>
      <div class="table-wrap"><table><thead><tr>
        <th>Atleta</th><th style="text-align:center;">Partidos</th><th style="text-align:center;">Goles</th><th style="text-align:center;">Asist.</th><th style="text-align:center;">TA</th><th style="text-align:center;">TR</th>
      </tr></thead><tbody>${statRows || '<tr><td colspan="6" style="text-align:center;color:#999;">No hay atletas inscritos.</td></tr>'}</tbody></table></div>
      <p class="page-sub" style="margin:8px 0 0;">${ic.activity} Entra al botón "Estadísticas" de cada juego para cargar las estadísticas personales por partido. Los totales se suman automáticamente aquí y también se acumulan en el panel de Estadísticas de cada atleta.</p>
    </div>
  `;
}
