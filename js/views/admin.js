import { state } from "../state.js";
import { CATEGORIES, categoryWithBirthYears, normalizeCategory, tournamentEnrollmentCategories } from "../constants.js";
import { ic } from "../icons.js";
import { escapeHtml, staffYearAthletes, matchesStaffYear } from "../utils.js";
import { statPill, badge } from "../render-helpers.js";
import { registrationCategoryOptions, registrationFields } from "../registration-fields.js";
import { renderNewsAdmin } from "../news.js";
import { galleryGroups, galleryMedia } from "../gallery.js";

export function renderAdmin(){
  if (!state.adminAuth) return `<p class="empty-msg">Acceso de administrador requerido.</p>`;
  const yearAthletes = staffYearAthletes(state.athletes, state.staffYear);
  const yearTorneos = state.torneos.filter(t => matchesStaffYear(t.fecha || t.anio || t.year, state.staffYear));
  const categoryFilteredTabs = ["atletas", "matriculas", "mensualidades", "uniformes", "torneos"];
  const costTypes = { matriculas: "matricula", mensualidades: "mensualidad", uniformes: "uniforme" };
  const editCost = athlete => `<button type="button" class="btn-outline" data-edit-costs="${escapeHtml(athlete.id)}" data-cost-type="${costTypes[state.adminTab]}">${ic.pencil} Costo y beca</button>`;
  const reportLinks = categoryFilteredTabs.includes(state.adminTab) ? `<details class="admin-report">
    <summary class="admin-report-trigger">${ic.download} Descargar reporte <span aria-hidden="true">${ic.chevronDown}</span></summary>
    <div class="admin-report-options" role="group" aria-label="Formato del reporte">
    ${[["xlsx", "Excel"], ["pdf", "PDF"]].map(([format, label]) => {
      const params = new URLSearchParams({
        key: "admin_report", report: state.adminTab, format, year: state.staffYear,
        category: state.adminCategory, month: state.mensualMonth,
      });
      return `<a href="/api/data?${escapeHtml(params)}" download>${ic.download} Descargar ${label}</a>`;
    }).join("")}
    </div>
  </details>` : "";
  const adminAthletes = state.adminCategory === "Todos" ? yearAthletes : yearAthletes.filter(a => a.categoria === state.adminCategory);
  const viewOptions = `<span class="admin-filter-label admin-view-label">Vista</span>${[
    ["grid", "Cuadrícula", ic.grid],
    ["list", "Lista", ic.list]
  ].map(([mode, label, icon]) => `<button type="button" class="view-toggle-btn ${state.adminViewMode === mode ? "active" : ""}" data-adminview="${mode}" aria-pressed="${state.adminViewMode === mode}">${icon} ${label}</button>`).join("")}`;
  const adminCategoryFilter = categoryFilteredTabs.includes(state.adminTab) ? `<div class="filters admin-category-filter"><span class="admin-filter-label">Categoría${state.adminTab === "torneos" ? " del reporte" : ""}</span>${["Todos", ...CATEGORIES].map(category => `<button class="chip ${state.adminCategory === category ? "active" : ""}" data-admincat="${category}">${category}</button>`).join("")}${state.adminTab === "torneos" ? "" : viewOptions}</div>` : "";
  const totalMensualidadesMes = yearAthletes.filter(a=>!a.becado).filter(a=>{
    const m = a.mensualidades && a.mensualidades[state.mensualMonth];
    return m && m.estado==="pagado";
  }).reduce((s,a)=>s+((a.mensualidades[state.mensualMonth]||{}).monto||0),0);
  const totalIngresos = yearAthletes.filter(a=>!a.becado && a.matricula.estado==="pagado").reduce((s,a)=>s+a.matricula.monto,0) + totalMensualidadesMes;
  const torneoIngresos = yearTorneos.reduce((sum,t)=>{
    const pagantes = state.athletes.filter(a=>!a.becado && a.torneos.some(at=>at.torneoId===t.id));
    return pagantes.reduce((total,a)=>total + Number(a.pagosTorneos?.[t.id]?.monto ?? t.monto ?? 0), sum);
  },0);
  const pendientes = yearAthletes.filter(a=>!a.becado && a.matricula.estado==="pendiente").length;

  const settingsTabs = [
    {key:"config",label:"Configuración de costos"},
    {key:"sedes",label:"Gestión de sedes"},
    {key:"site",label:"Configuración del sitio"},
    {key:"galeria",label:"Galería de imágenes"},
    {key:"portal",label:"Portal de Padres"},
  ];
  const inSettings = settingsTabs.some(tab => tab.key === state.adminTab);
  const tabButton = tab => `<button type="button" class="admin-tab ${state.adminTab === tab.key ? "active" : ""}" data-admintab="${tab.key}" ${state.adminTab === tab.key ? 'aria-current="true"' : ""}>${tab.label}</button>`;
  const mainTabs = [
    {key:"atletas",label:"Todos los atletas"},
    {key:"matriculas",label:"Pagos de matrícula"},
    {key:"mensualidades",label:"Mensualidades"},
    {key:"uniformes",label:"Pagos de uniformes"},
    {key:"torneos",label:"Torneos y pagos"},
    {key:"news",label:"Noticias"},
    {key:"pruebas",label:"Pruebas de Ingreso"},
    {key:"inscripciones",label:"Solicitudes de inscripción"},
  ];
  const tabs = mainTabs.map(tabButton).join("");
  const sectionTitle = [...mainTabs, ...settingsTabs].find(tab => tab.key === state.adminTab)?.label ?? "Panel Administrativo";
  const settingsMenu = `
    <details class="admin-settings-menu" ${inSettings ? "open" : ""}>
      <summary class="admin-tab"><span aria-hidden="true">${ic.settings}</span> Configuración <span class="admin-settings-chevron" aria-hidden="true">${ic.chevronDown}</span></summary>
      <div class="admin-settings-tabs">${settingsTabs.map(tabButton).join("")}</div>
    </details>`;

  let sectionControls = "";
  let body = "";
  if(state.adminTab==="config"){
    const configRows = CATEGORIES.map(c=>{
      const cfg = state.config[c] || {matricula:35, mensualidad:20};
      const count = adminAthletes.filter(a=>a.categoria===c).length;
      return `<tr>
        <td style="font-weight:700;font-size:15px;">${c}</td>
        <td style="text-align:center;">${count}</td>
        <td style="text-align:center;font-weight:700;">$${cfg.matricula}</td>
        <td style="text-align:center;font-weight:700;">$${cfg.mensualidad}</td>
      </tr>`;
    }).join("");
    body = `
      <div class="config-section">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
          <h3 class="dia-title" style="margin:0;">Costos por categoría</h3>
          <button class="btn-primary" id="btnEditConfig">${ic.pencil} Editar costos</button>
        </div>
        <div class="table-wrap">
          <table><thead><tr>
            <th>Categoría</th><th style="text-align:center;">Atletas</th><th style="text-align:center;">Matrícula ($)</th><th style="text-align:center;">Mensualidad ($)</th>
          </tr></thead><tbody>${configRows}</tbody></table>
        </div>
        <div class="config-info">
          <p>${ic.alert} Los costos se aplican al crear nuevos atletas y al generar cobros de mensualidad.</p>
        </div>
      </div>`;
  } else if(state.adminTab==="atletas"){
    const rows = adminAthletes.map(a=>`<tr>
      <td style="font-weight:600;">${escapeHtml(a.nombre)} ${escapeHtml(a.apellido)}</td>
      <td>${a.categoria}</td><td>${a.edad}</td><td>${escapeHtml(a.representante)}</td><td>${escapeHtml(a.telefono)}</td>
      <td>${a.becado ? badge("Becado","good") : badge(a.matricula.estado, a.matricula.estado==="pagado"?"good":"bad")}</td>
      <td><button class="link-btn" data-open="${a.id}" data-open-admin="true">Ver y editar perfil</button></td>
    </tr>`).join("");
    const cards = adminAthletes.map(a=>`<div class="mat-card admin-athlete-card"><div class="row1"><div class="name">${escapeHtml(a.nombre)} ${escapeHtml(a.apellido)}</div>${a.becado ? badge("Becado","good") : badge(a.categoria,"neutral")}</div><div class="info">${a.categoria} · ${a.edad} años · ${escapeHtml(a.representante)}</div><div class="info">${a.becado ? "Becado" : `Matrícula: ${a.matricula.estado}`}</div><button class="btn-outline" data-open="${a.id}" data-open-admin="true">Ver y editar perfil</button></div>`).join("");
    body = state.adminViewMode === "grid" ? `<div class="mat-grid">${cards}</div>` : `<div class="table-wrap">
      <table><thead><tr><th>Atleta</th><th>Categoría</th><th>Edad</th><th>Representante</th><th>Teléfono</th><th>Matrícula</th><th></th></tr></thead>
      <tbody>${rows}</tbody></table></div>`;
  } else if(state.adminTab==="matriculas"){
    const cards = adminAthletes.map(a=>`<div class="mat-card">
      <div class="row1"><div class="name">${escapeHtml(a.nombre)} ${escapeHtml(a.apellido)}</div>${badge(a.categoria,"neutral")}</div>
      <div class="info">${a.becado ? "Becado" : `Monto: $${a.matricula.monto} · Última fecha: ${a.matricula.fecha}`}</div>
      <div class="btns">
        <button class="bp ${a.matricula.estado==="pagado"?"on":""}" ${a.becado ? "disabled" : ""} data-matricula="${a.id}|pagado">Pagado</button>
        <button class="bd ${a.matricula.estado==="pendiente"?"on":""}" ${a.becado ? "disabled" : ""} data-matricula="${a.id}|pendiente">Pendiente</button>
        ${editCost(a)}
      </div></div>`).join("");
    body = `<div class="mat-grid ${state.adminViewMode === "list" ? "admin-list-view" : ""}">${cards}</div>`;
  } else if(state.adminTab==="mensualidades"){
    const mesActual = state.mensualMonth;
    const meses = [];
    for(let m=1;m<=12;m++){
      const key = `${state.staffYear}-${String(m).padStart(2,"0")}`;
      const label = ["","Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"][m];
      meses.push({key,label:label+" "+state.staffYear});
    }
    const monthBtns = meses.map(m=>
      `<button class="chip ${state.mensualMonth===m.key?"active":""}" data-mensualmonth="${m.key}">${m.label}</button>`
    ).join("");
    const totalMensualidades = adminAthletes.filter(a=>!a.becado).filter(a=>{
      const m = a.mensualidades && a.mensualidades[mesActual];
      return m && m.estado==="pagado";
    }).reduce((s,a)=>{
      const m = a.mensualidades[mesActual];
      return s + (m ? m.monto : 0);
    },0);
    const pendientesMes = adminAthletes.filter(a=>!a.becado).filter(a=>{
      const m = a.mensualidades && a.mensualidades[mesActual];
      return !m || m.estado!=="pagado";
    }).length;
    const cards = adminAthletes.map(a=>{
      if(!a.mensualidades) a.mensualidades = {};
      const m = a.mensualidades[mesActual];
      const estado = m ? m.estado : "pendiente";
      const monto = m?.monto ?? a._mensualidadMonto ?? state.config[a.categoria]?.mensualidad ?? 20;
      const fecha = m ? m.fecha : "—";
      return `<div class="mat-card">
        <div class="row1"><div class="name">${escapeHtml(a.nombre)} ${escapeHtml(a.apellido)}</div>${badge(a.categoria,"neutral")}</div>
        <div class="info">${a.becado ? "Becado" : `Monto: $${monto} · Última fecha: ${fecha}`}</div>
        <div class="btns">
          <button class="bp ${estado==="pagado"?"on":""}" ${a.becado ? "disabled" : ""} data-mensualidad="${a.id}|${mesActual}|1">Pagado</button>
          <button class="bd ${estado==="pendiente"?"on":""}" ${a.becado ? "disabled" : ""} data-mensualidad="${a.id}|${mesActual}|0">Pendiente</button>
          ${editCost(a)}
        </div></div>`;
    }).join("");
    sectionControls = `
      <div class="admin-month-controls">
        <div class="filters" role="group" aria-label="Mes de mensualidades">${monthBtns}</div>
        <button class="btn-primary green" id="btnInitMensualidades">${ic.plus} Iniciar mes</button>
      </div>
      <div class="stats-row">
        ${statPill(ic.dollar,"Recaudado mes","$"+totalMensualidades,"var(--green)")}
        ${statPill(ic.alert,"Pendientes",pendientesMes,"var(--red)")}
      </div>`;
    body = `
      <div class="mat-grid ${state.adminViewMode === "list" ? "admin-list-view" : ""}">${cards}</div>`;
  } else if(state.adminTab==="uniformes"){
    const cards = adminAthletes.map(a=>{
      const uniforme = a.uniformes || { monto:0, estado:"pendiente" };
      return `<div class="mat-card"><div class="row1"><div class="name">${escapeHtml(a.nombre)} ${escapeHtml(a.apellido)}</div>${a.becado ? badge("Becado","good") : badge(a.categoria,"neutral")}</div><div class="info">${a.becado ? "Becado" : `Monto: $${uniforme.monto || 0} · Última fecha: ${uniforme.fecha || "—"}`}</div><div class="btns"><button class="bp ${uniforme.estado === "pagado" ? "on" : ""}" ${a.becado ? "disabled" : ""} data-uniforme="${a.id}|pagado">Pagado</button><button class="bd ${uniforme.estado !== "pagado" ? "on" : ""}" ${a.becado ? "disabled" : ""} data-uniforme="${a.id}|pendiente">Pendiente</button>${editCost(a)}</div></div>`;
    }).join("");
    body = `<div class="config-info"><p>${ic.alert} Configura el monto y el estado del uniforme por atleta. El representante solo podrá consultar esta información.</p></div><div class="mat-grid ${state.adminViewMode === "list" ? "admin-list-view" : ""}">${cards}</div>`;
  } else if(state.adminTab==="torneos"){
    let torneosHtml = yearTorneos.map(t=>{
      const inscritos = state.athletes.filter(a=>a.torneos.some(at=>at.torneoId===t.id));
      const categories = tournamentEnrollmentCategories(t.categoria);
      const categoryOptions = categories.map((category, index) =>
        `<option value="${escapeHtml(category)}">${escapeHtml(category)}${index ? " · Categoría inferior" : " · Categoría del torneo"}</option>`).join("");
      const tournamentId = escapeHtml(t.id);

      const rows = inscritos.map(a=>{
        const nombre = `${escapeHtml(a.nombre)} ${escapeHtml(a.apellido)}`;
        const monto = a.pagosTorneos?.[t.id]?.monto ?? t.monto ?? 0;
        return `<li class="admin-tournament-athlete">
          <strong>${nombre} <span class="pay-cat">${escapeHtml(a.categoria)}</span></strong>
          <span>${a.becado ? badge("Becado","good") : `$${escapeHtml(monto)}`}</span>
          <div class="admin-tournament-actions">
            <button type="button" class="btn-outline" data-edit-costs="${escapeHtml(a.id)}" data-cost-type="torneo" data-cost-tournament="${tournamentId}" aria-label="Costo y beca de ${nombre}">${ic.pencil} Costo y beca</button>
            <button type="button" class="btn-outline" data-remove-tournament-athlete="${escapeHtml(a.id)}" data-tournament-id="${tournamentId}" aria-label="Quitar a ${nombre} del torneo">Quitar</button>
          </div>
        </li>`;
      }).join("");
      const enrollment = categories.length ? `<form class="admin-tournament-enrollment" data-enroll-tournament="${tournamentId}">
        <label for="enroll-category-${tournamentId}">Categoría del atleta</label>
        <select id="enroll-category-${tournamentId}" name="category">${categoryOptions}</select>
        <label for="enroll-${tournamentId}">Agregar atleta</label>
        <div class="admin-tournament-actions">
          <select id="enroll-${tournamentId}" name="athleteId" required>
            <option value="">Seleccionar atleta</option>
          </select>
          <button type="submit" class="btn-primary">${ic.plus} Inscribir</button>
        </div>
      </form>` : "";

      const statsSummary = inscritos.length > 0 ? (() => {
        let totalGoles = 0, totalAsist = 0;
        inscritos.forEach(a => {
          const st = a.estadisticas && a.estadisticas[t.id];
          if(st){ totalGoles += st.goles||0; totalAsist += st.asistencias||0; }
        });
        return `<div class="tor-stats-mini">${ic.activity} ${totalGoles} goles · ${totalAsist} asistencias</div>`;
      })() : "";

      return `<div class="torneo-card">
        <div class="head">
          <div>
            <div class="tname">${escapeHtml(t.nombre)}</div>
            <div class="tmeta"><span>${ic.cal} ${t.fecha}</span><span>Categoría ${t.categoria}</span><span>$${t.monto} por atleta</span></div>
            ${t.descripcion ? `<div class="tor-desc">${escapeHtml(t.descripcion)}</div>` : ""}
          </div>
          <div class="tor-actions-top">
            ${badge(inscritos.length+" inscritos","warn")}
            <button class="btn-icon" data-edit-torneo="${t.id}" title="Editar torneo">${ic.pencil}</button>
            <button class="btn-icon red" data-delete-tournament="${tournamentId}" title="Eliminar torneo">${ic.x}</button>
          </div>
        </div>
        ${statsSummary}
        <h3 class="admin-tournament-roster-title">Atletas inscritos</h3>
        ${rows ? `<ul class="admin-tournament-roster">${rows}</ul>` : '<p class="empty-msg">Aún no hay atletas inscritos.</p>'}
        ${enrollment}
        ${categories.length && state.sedes.some(sede => sede.id !== state.currentSede?.id && sede.estado !== "inactiva") ? `<details class="tournament-guest-panel" data-tournament-guests="${tournamentId}">
          <summary>Inscribir atletas de otra sede</summary>
          <label for="guest-sede-${tournamentId}">Sede del atleta</label>
          <select id="guest-sede-${tournamentId}" data-guest-sede>
            <option value="">Selecciona una sede</option>
            ${state.sedes.filter(sede => sede.id !== state.currentSede?.id && sede.estado !== "inactiva").map(sede =>
              `<option value="${escapeHtml(sede.id)}">${escapeHtml(sede.nombre)}</option>`).join("")}
          </select>
          <label for="guest-category-${tournamentId}">Categoría del atleta invitado</label>
          <select id="guest-category-${tournamentId}" data-guest-category>${categoryOptions}</select>
          <p role="status"></p>
          <div data-guest-roster></div>
        </details>` : ""}
      </div>`;
    }).join("");
    if(!yearTorneos.length){
      torneosHtml = `<p class="empty-msg">No hay torneos creados. Crea uno para comenzar.</p>`;
    }
    body = `<div style="display:flex;justify-content:flex-end;margin-bottom:12px;">
      <button class="btn-primary" id="btnAddTorneo">${ic.plus} Nuevo torneo</button>
    </div>${torneosHtml}`;
  } else if(state.adminTab==="sedes"){
    const sedeCards = state.sedes.map(s=>{
      const atletasCount = yearAthletes.filter(a=>a.sede_id===s.id).length;
      const torneosCount = yearTorneos.filter(t=>t.sede_id===s.id).length;
      return `
        <div class="sede-admin-card">
          <div class="sede-admin-header">
            <div>
              <h3>${escapeHtml(s.nombre)}</h3>
              <span class="sede-code-badge">${escapeHtml(s.codigo)}</span>
            </div>
            <span class="sede-status ${s.estado==='activa'?'active':'inactive'}">${s.estado==='activa'?ic.check:ic.x} ${s.estado}</span>
          </div>
          <div class="sede-admin-meta">
            <p>${ic.mapPin} ${escapeHtml(s.direccion||"Sin dirección")}</p>
            <p>${ic.phone} ${escapeHtml(s.telefono||"Sin teléfono")}</p>
            <p>${ic.mail} ${escapeHtml(s.email||"Sin email")}</p>
          </div>
          <div class="sede-admin-stats">
            <span>${ic.users} ${atletasCount} atletas</span>
            <span>${ic.shield} ${torneosCount} torneos</span>
          </div>
          <div class="sede-admin-actions">
            <button class="btn-outline" data-edit-sede="${s.id}">${ic.pencil} Editar</button>
            ${state.sedes.length > 1 ? `<button class="btn-outline red" data-delete-sede="${s.id}">${ic.x} Eliminar</button>` : ''}
          </div>
        </div>
      `;
    }).join("");
    body = `
      <div style="display:flex;justify-content:flex-end;margin-bottom:12px;">
        <button class="btn-primary" id="btnAddSede">${ic.plus} Nueva sede</button>
      </div>
      <div class="sede-admin-grid">${sedeCards}</div>
      <div class="config-info" style="margin-top:24px;">
        <p>${ic.alert} Cada sede tiene su propia base de datos aislada. Los atletas, torneos y pagos pertenecen a una sede específica.</p>
      </div>
    `;
  } else if(state.adminTab==="news") {
    body = renderNewsAdmin();
  } else if(state.adminTab==="site") {
    // Site content management
    const sc = state.siteContent;
    body = `
      <div class="site-config-section">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:24px;">
          <h3 class="dia-title" style="margin:0;">Hero Principal</h3>
        </div>
        <div class="config-fields-grid">
          <div class="config-field-full">
            <label>Título Principal</label>
            <input type="text" id="siteHeroTitle" value="${escapeHtml(sc.hero?.title || "")}" placeholder="DEPORTIVO ITALIA ACADEMY">
          </div>
          <div class="config-field-full">
            <label>Subtítulo</label>
            <textarea id="siteHeroSubtitle" rows="2" placeholder="Formando futbolistas, desarrollando talentos y construyendo valores.">${escapeHtml(sc.hero?.subtitle || "")}</textarea>
          </div>
          <div class="config-field-half">
            <label>Botón Principal</label>
            <input type="text" id="siteHeroCtaPrimary" value="${escapeHtml(sc.hero?.ctaPrimary || "")}" placeholder="Conoce nuestra academia">
          </div>
          <div class="config-field-half">
            <label>Botón Secundario</label>
            <input type="text" id="siteHeroCtaSecondary" value="${escapeHtml(sc.hero?.ctaSecondary || "")}" placeholder="Sistema Staff">
          </div>
        </div>

        <h3 class="dia-title" style="margin:32px 0 16px;">¿Quiénes Somos?</h3>
        <div class="config-fields-grid">
          <div class="config-field-full">
            <label>Historia</label>
            <textarea id="siteHistoria" rows="3" placeholder="Historia de la academia...">${escapeHtml(sc.nosotros?.historia || "")}</textarea>
          </div>
          <div class="config-field-half">
            <label>Misión</label>
            <textarea id="siteMision" rows="3" placeholder="Misión de la academia...">${escapeHtml(sc.nosotros?.mision || "")}</textarea>
          </div>
          <div class="config-field-half">
            <label>Visión</label>
            <textarea id="siteVision" rows="3" placeholder="Visión de la academia...">${escapeHtml(sc.nosotros?.vision || "")}</textarea>
          </div>
          <div class="config-field-half">
            <label>Valores</label>
            <textarea id="siteValores" rows="3" placeholder="Valores separados por comas...">${escapeHtml(sc.nosotros?.valores || "")}</textarea>
          </div>
          <div class="config-field-half">
            <label>Filosofía</label>
            <textarea id="siteFilosofia" rows="3" placeholder="Filosofía deportiva...">${escapeHtml(sc.nosotros?.filosofia || "")}</textarea>
          </div>
          <div class="config-field-half">
            <label>Metodología</label>
            <textarea id="siteMetodologia" rows="3" placeholder="Metodología de entrenamiento...">${escapeHtml(sc.nosotros?.metodologia || "")}</textarea>
          </div>
        </div>

        <h3 class="dia-title" style="margin:32px 0 16px;">Información de Contacto</h3>
        <div class="config-fields-grid">
          <div class="config-field-half">
            <label>Teléfono</label>
            <input type="text" id="siteTelefono" value="${escapeHtml(sc.contacto?.telefono || "")}" placeholder="+507 000-0000">
          </div>
          <div class="config-field-half">
            <label>WhatsApp</label>
            <input type="text" id="siteWhatsapp" value="${escapeHtml(sc.contacto?.whatsapp || "")}" placeholder="+507 000-0000">
          </div>
          <div class="config-field-half">
            <label>Email</label>
            <input type="email" id="siteEmail" value="${escapeHtml(sc.contacto?.email || "")}" placeholder="info@deportivoitalia.com">
          </div>
        </div>

        <div style="margin-top:24px;">
          <button class="btn-primary" id="btnSaveSiteContent">${ic.save} Guardar cambios</button>
        </div>
      </div>

    `;
  } else if(state.adminTab==="galeria"){
    body = `
      <section class="site-config-section">
        <div class="gallery-admin-toolbar">
          <h3 class="dia-title">Galería de imágenes</h3>
          <button class="btn-primary" id="btnAddGaleria">${ic.plus} Agregar foto o video</button>
        </div>
        <div class="filters gallery-admin-views" role="group" aria-label="Vista de la galería">${viewOptions}</div>
        ${renderGaleriaAdmin()}
      </section>
    `;
  } else if(state.adminTab==="portal"){
    const accounts = state.parentAccounts || [];
    const accountRows = accounts.map(account => {
      const links = (account.links || []).map(link => { const athlete = state.athletes.find(a => String(a.id) === String(link.athlete_id)); return `<span class="badge neutral">${escapeHtml(athlete ? `${athlete.nombre} ${athlete.apellido}` : link.athlete_id)} <button type="button" data-parent-unlink="${account.id}|${link.athlete_id}|${link.sede_id}" title="Desvincular">×</button></span>`; }).join(' ') || '<span class="empty-msg">Sin atletas vinculados</span>';
      return `<tr><td>${escapeHtml(account.full_name)}</td><td>${escapeHtml(account.email)}</td><td>${badge(account.status, account.status === 'activo' ? 'good' : account.status === 'desactivado' ? 'bad' : 'warn')}</td><td>${links}</td><td>${account.last_login_at ? new Date(account.last_login_at).toLocaleString('es-PA') : 'Nunca'}</td><td><select data-parent-athlete="${account.id}"><option value="">Vincular atleta…</option>${state.athletes.map(a => `<option value="${escapeHtml(a.id)}">${escapeHtml(`${a.nombre} ${a.apellido}`)}</option>`).join('')}</select><button class="btn-outline" data-parent-link="${account.id}">Vincular</button><button class="btn-outline" data-parent-status="${account.id}|${account.status === 'activo' ? 'desactivado' : 'activo'}">${account.status === 'activo' ? 'Desactivar' : 'Activar'}</button>${account.has_password ? "" : `<button type="button" class="btn-outline" data-parent-enable="${account.id}">Habilitar primer acceso</button>`}</td></tr>`;
    }).join('');
    body = `<div class="config-section"><h3 class="dia-title">Crear representante</h3><form id="parentAccountForm" class="config-fields-grid"><div><label>Nombre completo</label><input name="full_name" required></div><div><label>Correo electrónico</label><input name="email" type="email" required></div><button class="btn-primary" type="submit">${ic.plus} Crear cuenta</button><p id="parentAccountMessage" class="config-info" role="status"></p></form><div id="parentAccessResult" hidden><label for="parentAccessLink">Enlace de primer acceso</label><input id="parentAccessLink" type="url" readonly><button type="button" class="btn-outline" id="copyParentAccess">Copiar enlace</button></div></div><div class="table-wrap"><table><thead><tr><th>Representante</th><th>Correo</th><th>Estado</th><th>Atletas vinculados</th><th>Último acceso</th><th>Acciones</th></tr></thead><tbody>${accountRows || '<tr><td colspan="6" class="empty-msg">No hay representantes registrados.</td></tr>'}</tbody></table></div><div class="config-info"><p>${ic.alert} Habilita el primer acceso y envía el enlace generado al correo registrado del representante. El enlace vence en 48 horas.</p></div>`;
  } else if(state.adminTab==="inscripciones"){
    const requests = state.adminRegistrationRequests || [];
    const cards = requests.map(request => {
      const status = request.status || "pendiente";
      const id = escapeHtml(request.id || "");
      const category = normalizeCategory(request.category);
      const submittedAt = new Date(request.created_at || Date.now());
      const seasonDate = Number.isFinite(submittedAt.getTime()) ? submittedAt : new Date();
      const options = registrationCategoryOptions(category);
      const actions = status === "pendiente" ? `
        <label class="registration-category">Categoría de inscripción
          <select data-registration-category required>
            ${CATEGORIES.includes(category) ? "" : '<option value="">Selecciona una categoría</option>'}
            ${options.map(option => `<option value="${option}">${categoryWithBirthYears(option, seasonDate)}</option>`).join("")}
          </select>
        </label>
        <button type="button" class="bp" data-registration-accept="${id}">${ic.check} Aceptar</button>
        <button type="button" class="bd" data-registration-decline="${id}">${ic.x} Declinar</button>
      ` : request.athlete_id ? badge("Atleta creado", "good") : "";
      return `<article class="mat-card registration-card">
        <header class="registration-card-header">
          <div><h3>${escapeHtml(request.athlete_name || "Atleta")}</h3><p>${id} · ${escapeHtml(category ? categoryWithBirthYears(category, seasonDate) : "Categoría por asignar")}</p></div>
          ${badge(status, status === "aceptada" ? "good" : status === "declinada" ? "bad" : "warn")}
        </header>
        ${renderRegistrationDetails(request)}
        ${actions ? `<div class="btns">${actions}</div>` : ""}
      </article>`;
    }).join("");
    body = `<div class="registration-list">${cards || '<p class="empty-msg">No hay solicitudes de inscripción.</p>'}</div>`;
  } else if(state.adminTab==="pruebas"){
    const requests = state.adminTrialRequests || [];
    const pendingCount = requests.filter(r => r.status === 'pendiente').length;
    const confirmedCount = requests.filter(r => r.status === 'confirmada').length;
    const completedCount = requests.filter(r => r.status === 'realizada').length;
    const noShowCount = requests.filter(r => r.status === 'no_asistio').length;
    const cancelledCount = requests.filter(r => r.status === 'cancelada').length;
    const todayKey = new Date().toISOString().slice(0, 10);
    const weekStart = new Date(); weekStart.setDate(weekStart.getDate() - weekStart.getDay() + 1);
    const weekKey = weekStart.toISOString().slice(0, 10);
    const todayCount = requests.filter(r => (r.test_date || r.preferred_date) === todayKey).length;
    const weekCount = requests.filter(r => (r.test_date || r.preferred_date) >= weekKey && (r.test_date || r.preferred_date) <= todayKey).length;
    const categoryCounts = CATEGORIES.map(category => `${category}: ${requests.filter(r => (r.category || '').toUpperCase() === category).length}`).join(' · ');
    const calendarGroups = {};
    requests.forEach(r => { const date = r.test_date || r.preferred_date; if (date) (calendarGroups[date] ||= []).push(r); });
    const calendarHtml = Object.keys(calendarGroups).sort().map(date => `<div class="trial-calendar-day"><strong>${new Date(`${date}T12:00:00`).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}</strong>${calendarGroups[date].sort((a,b) => String(a.test_time || a.preferred_time_slot).localeCompare(String(b.test_time || b.preferred_time_slot))).map(r => `<span>${r.test_time || r.preferred_time_slot} — ${escapeHtml(r.athlete_name)} — ${escapeHtml(r.category || '')}</span>`).join('')}</div>`).join('') || '<p class="empty-msg">No hay pruebas programadas.</p>';
    
    const rows = requests.map(r => {
      const sede = state.sedes.find(s => s.id === r.sede_id);
      const sedeName = sede ? sede.nombre : 'Desconocida';
       const dateValue = r.test_date || r.preferred_date;
       const date = new Date(`${dateValue}T12:00:00`).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
       const timeValue = r.test_time || r.preferred_time_slot;
       const timeLabel = timeValue === '16:30' ? '4:30 PM' : '5:00 PM';
       const category = r.category || (r.age_category === 'U4_U6' ? 'U4/U6' : 'U8/U10/U12');
       const statusBadge = badge(r.status === 'no_asistio' ? 'No asistió' : r.status, r.status === 'realizada' ? 'good' : r.status === 'cancelada' || r.status === 'no_asistio' ? 'bad' : 'neutral');
      
      return `<tr>
         <td>${escapeHtml(r.registration_code || r.id || '')}</td>
         <td>${escapeHtml(r.representative_name)}</td>
        <td>${escapeHtml(r.athlete_name)}</td>
        <td>${date}</td>
        <td>${timeLabel}</td>
         <td>${escapeHtml(category)}${r.athlete_age ? ` (${r.athlete_age} años)` : ''}</td>
        <td>${escapeHtml(sedeName)}</td>
        <td>${escapeHtml(r.email)}</td>
        <td>${escapeHtml(r.phone)}</td>
         <td>${statusBadge}</td>
         <td>${escapeHtml(r.notes || '')}</td>
        <td>
          <div class="btn-group">
             <button class="bp" data-trial-edit="${r.id}" title="Editar registro">${ic.pencil} Editar</button>
             <button class="bd" data-trial-delete="${r.id}" title="Eliminar registro">${ic.x} Eliminar</button>
             ${r.status === 'pendiente' ? `<button class="bp" data-trial-status="${r.id}|confirmada">${ic.check} Confirmar</button>` : ''}
             ${r.status === 'confirmada' ? `<button class="bp" data-trial-status="${r.id}|realizada">${ic.checkCircle} Realizada</button><button class="bd" data-trial-status="${r.id}|no_asistio">No asistió</button>` : ''}
            ${r.status !== 'cancelada' ? `<button class="bd" data-trial-status="${r.id}|cancelada">${ic.x} Cancelar</button>` : ''}
          </div>
        </td>
      </tr>`;
    }).join("");
    
    body = `
      <div class="pruebas-header">
        <div class="pruebas-stats">
          <div class="stat-card total">${ic.clipboard} <span>${requests.length}</span> <span>Total</span></div>
          <div class="stat-card pending">${ic.clock} <span>${pendingCount}</span> <span>Pendientes</span></div>
          <div class="stat-card confirmed">${ic.checkCircle} <span>${confirmedCount}</span> <span>Confirmadas</span></div>
          <div class="stat-card completed">${ic.checkCircle} <span>${completedCount}</span> <span>Realizadas</span></div>
          <div class="stat-card cancelled">${ic.xCircle} <span>${cancelledCount}</span> <span>Canceladas</span></div>
          <div class="stat-card total">${ic.calendar} <span>${todayCount}</span> <span>Hoy</span></div>
          <div class="stat-card total">${ic.calendar} <span>${weekCount}</span> <span>Esta semana</span></div>
        </div>
        <div class="pruebas-filters">
          <select id="filterStatus" class="filter-select">
            <option value="">Todos los estados</option>
            <option value="pendiente">Pendientes</option>
            <option value="confirmada">Confirmadas</option>
            <option value="realizada">Realizadas</option>
            <option value="no_asistio">No asistió</option>
            <option value="cancelada">Canceladas</option>
          </select>
          <select id="filterSede" class="filter-select">
            <option value="">Todas las sedes</option>
            ${state.sedes.map(s => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.nombre)}</option>`).join('')}
          </select>
          <input type="search" id="filterSearch" class="filter-input" placeholder="Buscar atleta, representante o teléfono">
          <select id="filterCategory" class="filter-select"><option value="">Todas las categorías</option>${CATEGORIES.map(c => `<option value="${c}">${c}</option>`).join('')}</select>
          <input type="date" id="filterDate" class="filter-input" title="Fecha exacta">
          <input type="date" id="filterDateFrom" class="filter-input" title="Desde">
          <input type="date" id="filterDateTo" class="filter-input" title="Hasta">
          <button class="btn-secondary" id="btnSearchPruebas">${ic.search} Buscar</button>
          <button class="btn-outline" id="btnClearPruebas">Limpiar</button>
          <button class="btn-secondary" id="btnExportPruebas">${ic.download} Exportar CSV</button>
        </div>
      </div>
      <div class="trial-calendar"><h3 class="dia-title">Calendario de pruebas</h3>${calendarHtml}</div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>ID</th><th>Representante</th>
              <th>Atleta</th>
              <th>Fecha</th>
              <th>Horario</th>
              <th>Categoría</th>
              <th>Sede</th>
              <th>Email</th>
              <th>Teléfono</th>
              <th>Estado</th>
              <th>Observaciones</th><th>Acciones</th>
            </tr>
          </thead>
          <tfoot><tr><td colspan="12" class="trial-category-summary">${escapeHtml(categoryCounts)}</td></tr></tfoot>
          <tbody>${rows || `<tr><td colspan="12" class="empty-msg">No hay solicitudes de prueba registradas</td></tr>`}</tbody>
        </table>
      </div>
    `;
  }

  return `
    <div class="admin-layout"><aside class="admin-sidebar"><div class="admin-sidebar-title">Secciones</div><div class="admin-tabs">${tabs}${settingsMenu}</div></aside><section class="admin-content" aria-labelledby="admin-section-title">
    <header class="admin-section-header">
      <p class="page-sub">Panel Administrativo</p>
      <h1 class="page-title dia-title" id="admin-section-title">${sectionTitle}</h1>
    </header>
    ${inSettings || costTypes[state.adminTab] || ["news", "inscripciones"].includes(state.adminTab) ? "" : `<div class="stats-row">
      ${statPill(ic.users,"Total atletas", yearAthletes.length,"var(--pitch)")}
      ${statPill(ic.card,"Ingresos matrícula", "$"+totalIngresos,"var(--green)")}
      ${statPill(ic.trophy,"Ingresos torneos", "$"+torneoIngresos,"var(--red)")}
      ${statPill(ic.alert,"Matrículas pendientes", pendientes,"var(--red)")}
    </div>`}
    ${adminCategoryFilter}
    ${sectionControls}
    ${reportLinks}
    ${state.adminTab==="matriculas" ? `<div class="charts-row"><div class="chart-card"><h4>Matrículas: pagado vs pendiente</h4><div class="chart-wrap short"><canvas id="chartAdminMatricula"></canvas></div></div></div>` : state.adminTab==="mensualidades" ? `<div class="charts-row"><div class="chart-card"><h4>Mensualidades: pagado vs pendiente</h4><div class="chart-wrap short"><canvas id="chartAdminMensualidades"></canvas></div></div></div>` : state.adminTab==="uniformes" ? `<div class="charts-row"><div class="chart-card"><h4>Uniformes: pagado vs pendiente</h4><div class="chart-wrap short"><canvas id="chartAdminUniformes"></canvas></div></div></div>` : state.adminTab==="torneos" ? `<div class="charts-row"><div class="chart-card"><h4>Recaudación por torneo ($)</h4><div class="chart-wrap short"><canvas id="chartAdminTorneos"></canvas></div></div><div class="chart-card"><h4>Inscritos a torneos por categoría</h4><div class="chart-wrap short"><canvas id="chartAdminCatTorneos"></canvas></div></div></div>` : ""}
    ${body}</section></div>
  `;
}

function renderRegistrationDetails(request) {
  const answers = [
    ["athlete_age", "Edad"],
    ["representative_name", "Representante"],
    ["phone", "Teléfono"],
    ["email", "Correo"],
    ...registrationFields,
    ["notes", "Comentarios"],
    ["decline_reason", "Motivo de rechazo"],
  ].filter(([name]) => request[name]);
  const documents = request.has_identity_documents ? `<div class="registration-documents">${["atleta", "representante"].map(kind => {
    const params = new URLSearchParams({ key: "registration_document", id: request.id, kind });
    return `<button type="button" class="btn-outline" data-registration-download="/api/data?${escapeHtml(params)}">${ic.download} Cédula del ${kind}</button>`;
  }).join("")}</div><p class="registration-download-status" role="status"></p>` : "<p>Sin cédulas adjuntas.</p>";
  return `<details class="registration-details"><summary>Ver datos de inscripción</summary>
    <dl>${answers.map(([name, label]) => `<div><dt>${label}</dt><dd>${escapeHtml(request[name])}</dd></div>`).join("")}</dl>
    ${documents}
  </details>`;
}

function renderGaleriaAdmin() {
  const galeria = state.siteContent.galeria || [];
  if (galeria.length === 0) {
    return `<p class="empty-msg">Todavía no hay fotos ni videos en la galería.</p>`;
  }
  return galleryGroups(galeria).map(([category, entries]) => `
    <section class="gallery-category"><h4>${escapeHtml(category)}</h4>
    <div class="galeria-admin-grid${state.adminViewMode === "list" ? " galeria-admin-list" : ""}">
      ${entries.map(({ item: img, index: idx }) => `
        <div class="galeria-admin-item">
          <div class="galeria-admin-preview">${galleryMedia(img)}</div>
          <div class="galeria-admin-overlay">
            <button class="btn-delete-galeria" data-delete-galeria="${idx}" aria-label="Eliminar archivo">${ic.x}</button>
          </div>
          <p class="galeria-desc">${escapeHtml(img.descripcion || "")}</p>
        </div>
      `).join("")}
    </div></section>
  `).join("");
}
