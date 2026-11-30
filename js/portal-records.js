import { escapeHtml } from "./utils.js";
import { calendarGames, compareGameSchedule, formatGameDate } from "./game-attendance.js";
import { tournamentStats } from "./tournament-stats.js";

export function renderParentGameCalendar(athlete, tournaments) {
  const links = Array.isArray(athlete.torneos) ? athlete.torneos : [];
  const enrolled = tournaments.filter(tournament => links.some(link =>
    String(link.torneoId || link.id) === String(tournament.id) &&
    (!tournament.sede_id || tournament.sede_id === (link.tournamentSedeId || athlete.sede_id))
  )).sort((a, b) => compareGameSchedule(b, a));
  if (!enrolled.length) return '<p class="portal-empty">El atleta aún no está inscrito en un torneo con calendario.</p>';
  const label = tournament => [tournament.nombre, tournament.categoria, String(tournament.fecha || tournament.anio || tournament.year || "").slice(0, 4)].filter(Boolean).join(" · ");
  return `<div class="portal-tournament-selector">
      <label for="parentTournamentSelect">Torneo del atleta</label>
      <select id="parentTournamentSelect">${enrolled.map((tournament, index) =>
        `<option value="${index}">${escapeHtml(label(tournament))}</option>`).join("")}</select>
    </div>
    ${enrolled.map((tournament, index) => {
      const stats = tournamentStats(athlete, tournament);
      return `<section class="portal-tournament-panel" data-parent-tournament="${index}" ${index ? "hidden" : ""}>
        <header class="portal-tournament-header">
          <div><p>${escapeHtml([tournament.categoria, formatGameDate(tournament.fecha)].filter(Boolean).join(" · "))}</p>
          <h4>${escapeHtml(tournament.nombre || "Torneo")}</h4>
          ${tournament.descripcion ? `<p>${escapeHtml(tournament.descripcion)}</p>` : ""}</div>
          <dl><div><dt>Partidos</dt><dd>${escapeHtml(stats.partidosJugados || 0)}</dd></div>
          <div><dt>Goles</dt><dd>${escapeHtml(stats.goles || 0)}</dd></div>
          <div><dt>Asistencias</dt><dd>${escapeHtml(stats.asistencias || 0)}</dd></div></dl>
        </header>
        ${renderTournamentGames(athlete, tournament)}
      </section>`;
    }).join("")}`;
}

function renderTournamentGames(athlete, tournament) {
  const games = calendarGames([tournament]);
  const scheduled = games.filter(({ game }) => game.estado !== "jugado")
    .sort((a, b) => compareGameSchedule(a.game, b.game));
  const results = games.filter(({ game }) => game.estado === "jugado")
    .sort((a, b) => compareGameSchedule(b.game, a.game));
  const section = (title, entries) => entries.length ? `<h4 class="portal-game-group-title">${title}</h4>
    <div class="portal-game-grid">${entries.map(({ game, tournament }) => {
      const played = game.estado === "jugado";
      const stats = athlete.juegosStats?.[tournament.id]?.[game.id] || {};
      return `<article class="portal-info-card portal-game">
        <h5>vs. ${escapeHtml(game.rival || "Rival por confirmar")}</h5>
        <dl>
          <div><dt>Fecha</dt><dd>${escapeHtml(formatGameDate(game.fecha))}</dd></div>
          <div><dt>Hora de Panamá</dt><dd>${escapeHtml(game.hora || "Por confirmar")}</dd></div>
          <div><dt>Categoría</dt><dd>${escapeHtml(game.categoria || tournament.categoria || "Por confirmar")}</dd></div>
          <div><dt>Cancha</dt><dd>${escapeHtml(game.cancha || "Por confirmar")}</dd></div>
        </dl>
        ${played ? `<p class="portal-game-result"><strong>Resultado ${escapeHtml(game.marcadorF ?? 0)} – ${escapeHtml(game.marcadorC ?? 0)}</strong><span>${escapeHtml(stats.goles || 0)} goles · ${escapeHtml(stats.asistencias || 0)} asistencias</span></p>` : ""}
      </article>`;
    }).join("")}</div>` : "";
  return games.length ? section("Juegos por jugar", scheduled) + section("Resultados", results) :
    '<p class="portal-empty">Este torneo aún no tiene juegos registrados.</p>';
}

export function uniformPayments(athlete) {
  if (athlete.becado) return [["Uniforme", { monto: 0, estado: "Becado" }]];
  const source = athlete.uniformes || athlete.pagosUniformes || athlete.pagoUniforme || {};
  if (Array.isArray(source)) {
    return source.map((payment, index) => [payment.concepto || payment.nombre || `Uniforme ${index + 1}`, payment]);
  }
  if (["monto", "estado", "fecha"].some(key => key in source)) {
    return [[source.concepto || source.nombre || "Uniforme", source]];
  }
  return Object.entries(source).filter(([, payment]) => payment && typeof payment === "object");
}

export function renderUniformPayments(athlete) {
  return uniformPayments(athlete).map(([label, payment]) => {
    const amount = payment.monto == null || payment.monto === "" ? "—" :
      new Intl.NumberFormat("es-PA", { style: "currency", currency: "USD" }).format(Number(payment.monto));
    const status = payment.estado || "No registrado";
    return `<tr><td>${escapeHtml(label)}</td><td>${escapeHtml(athlete.becado ? "Becado" : amount)}</td>
      <td><span class="portal-status ${["pagado", "becado"].includes(status.toLowerCase()) ? "" : "negative"}">${escapeHtml(status)}</span></td>
      <td>${escapeHtml(payment.fecha || "—")}</td></tr>`;
  }).join("") || '<tr><td colspan="4">No hay pagos de uniformes registrados.</td></tr>';
}

export function renderParentEvaluations(athlete) {
  const evaluations = Array.isArray(athlete.evaluaciones) ? athlete.evaluaciones : Object.values(athlete.evaluaciones || {});
  const groups = {};
  for (const evaluation of evaluations) {
    const month = String(evaluation.periodo || evaluation.fecha || "").slice(0, 7);
    const period = /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : "Sin mes";
    (groups[period] ||= []).push(evaluation);
  }
  return Object.entries(groups).sort(([a], [b]) => b.localeCompare(a)).map(([period, entries]) => {
    const month = period === "Sin mes" ? period : new Date(`${period}-15T12:00:00`)
      .toLocaleDateString("es-PA", { month: "long", year: "numeric" });
    return `<section class="portal-evaluation-month"><h4>${escapeHtml(month)}</h4>${entries.map(evaluation => {
      const metrics = Object.entries(evaluation.items || {});
      const values = metrics.map(([, value]) => value === "" || value == null ? NaN : Number(value))
        .filter(value => Number.isFinite(value) && value >= 0 && value <= 10);
      const average = values.length ? (values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(1) : "—";
      const notes = evaluation.observaciones || evaluation.observacion || evaluation.notas || "";
      return `<article class="portal-evaluation">
        <header class="portal-evaluation-heading"><div><strong>${escapeHtml(evaluation.descripcion || "Evaluación deportiva")}</strong>
          <span>${escapeHtml(evaluation.fecha || period)}</span></div>
          <div class="portal-evaluation-score"><span>Promedio</span><b>${average}<small> / 10</small></b></div></header>
        <details class="portal-evaluation-breakdown" open><summary>Detalle de habilidades <span>${metrics.length} criterios</span></summary>
          <div class="portal-evaluation-details">${metrics.map(([name, value], index) => {
            const score = Number(value);
            const valid = value !== "" && value != null && Number.isFinite(score) && score >= 0 && score <= 10;
            return `<div class="portal-evaluation-skill skill-tone-${index % 5}">
              <div><strong>${escapeHtml(name)}</strong><b>${escapeHtml(valid ? score : "—")}<small> / 10</small></b></div>
              ${valid ? `<meter min="0" max="10" value="${score}" aria-label="${escapeHtml(name)}">${score} de 10</meter>` : ""}
            </div>`;
          }).join("") || '<p class="portal-empty">Sin criterios registrados.</p>'}</div>
        </details>
        <div class="portal-evaluation-notes"><h5>Observaciones del entrenador</h5><p>${escapeHtml(notes || "Sin observaciones registradas.")}</p></div>
      </article>`;
    }).join("")}</section>`;
  }).join("") || '<p class="portal-empty">No hay evaluaciones publicadas.</p>';
}
