import { state } from "./state.js";
import { CONTACT_EMAIL, categoryWithBirthYears } from "./constants.js";
import { registrationProfile } from "./registration-fields.js";

import { formatTrialDate, formatTrialTime, trialTimeForCategory } from "./trial-date-time.js";

function formatDateInput(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function attachPublicEvents() {
  let selectedDate = null;
  let trialDialogVersion = 0;
  const academySection = document.getElementById("nosotros");
  const academyWork = document.getElementById("trabajo");
  if (academySection) {
    document.querySelectorAll('a[href="#nosotros"]').forEach(link => {
      link.onclick = (event) => {
        event.preventDefault();
        state.academyRevealed = true;
        const newsSection = document.getElementById("noticias");
        if (newsSection) {
          newsSection.hidden = true;
          newsSection.style.display = "none";
        }
        academySection.hidden = false;
        if (academyWork) academyWork.hidden = false;
        academySection.scrollIntoView({ block: "start" });
      };
    });
  }
  const contactForm = document.getElementById("contactForm");
  if (contactForm) contactForm.onsubmit = (event) => {
    event.preventDefault();
    const fields = new FormData(contactForm);
    const subject = encodeURIComponent(String(fields.get("asunto")).trim());
    const body = encodeURIComponent(
      `Nombre: ${fields.get("nombre")}\r\nCorreo: ${fields.get("email")}\r\n\r\n${fields.get("mensaje")}`
    );
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;
  };

  // --- Trial Request Modal Events ---
  const btnTrialRequest = document.getElementById("btnTrialRequest");
  let trialOpener = btnTrialRequest;
  if (btnTrialRequest) {
    btnTrialRequest.onclick = () => openTrialModal(btnTrialRequest);
  }
  document.getElementById("app").addEventListener("click", event => {
    const button = event.target.closest("button[data-trial-sede]");
    if (button) openTrialModal(button, button.dataset.trialSede);
  });

  const btnEnrollmentRequest = document.getElementById("btnEnrollmentRequest");
  const enrollmentModal = document.getElementById("enrollmentModal");
  const enrollmentForm = document.getElementById("enrollmentForm");
  const contactStep = document.getElementById('enrollContactStep');
  const detailsStep = document.getElementById('enrollDetailsStep');
  const birthDate = document.getElementById('enroll-birth_date');
  const profileStatus = document.getElementById('enrollProfile');
  const enrollmentError = document.getElementById('enrollError');
  const enrollmentSuccess = document.getElementById('enrollmentSuccess');
  const enrollmentSubmit = document.getElementById('enrollSubmit');
  const enrollmentBack = document.getElementById('enrollBack');
  const enrollmentSubmitLabel = enrollmentSubmit?.innerHTML;

  function updateEnrollmentProfile() {
    const profile = registrationProfile(birthDate.value);
    birthDate.setCustomValidity(birthDate.value && !profile ? 'Revisa la fecha de nacimiento del atleta.' : '');
    profileStatus.textContent = profile
      ? `Edad: ${profile.age} años · Categoría sugerida: ${profile.category ? categoryWithBirthYears(profile.category) : 'Por asignar por la academia'}`
      : 'La edad y la categoría sugerida se calculan a partir de la fecha de nacimiento.';
  }

  function showEnrollmentStep(showDetails) {
    contactStep.hidden = showDetails;
    detailsStep.hidden = !showDetails;
    (showDetails ? detailsStep : contactStep).querySelector('h3').focus();
  }

  const closeEnrollment = () => {
    if (enrollmentSubmit?.disabled) return;
    enrollmentModal.style.display = 'none';
    document.body.style.overflow = '';
    btnEnrollmentRequest?.focus();
  };
  if (btnEnrollmentRequest && enrollmentModal) btnEnrollmentRequest.onclick = () => {
    enrollmentModal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
    if (enrollmentForm.hidden) {
      enrollmentForm.hidden = false;
      enrollmentSuccess.style.display = 'none';
      showEnrollmentStep(false);
    } else {
      showEnrollmentStep(contactStep.hidden);
    }
  };
  document.getElementById('closeEnrollmentModal')?.addEventListener('click', closeEnrollment);
  document.getElementById('btnCloseEnrollment')?.addEventListener('click', closeEnrollment);
  enrollmentModal?.addEventListener('click', e => { if (e.target === enrollmentModal) closeEnrollment(); });
  enrollmentModal?.addEventListener('keydown', event => { if (event.key === 'Escape') closeEnrollment(); });
  birthDate?.addEventListener('input', updateEnrollmentProfile);
  enrollmentBack?.addEventListener('click', () => showEnrollmentStep(false));
  enrollmentForm?.addEventListener('input', () => { enrollmentError.textContent = ''; });
  if (enrollmentForm) enrollmentForm.onsubmit = async (e) => {
    e.preventDefault();
    if (enrollmentSubmit.disabled) return;
    enrollmentError.textContent = '';
    updateEnrollmentProfile();
    for (const control of contactStep.querySelectorAll('input, select')) {
      if (control.validity.valid) continue;
      showEnrollmentStep(false);
      control.reportValidity();
      return;
    }
    if (detailsStep.hidden) {
      showEnrollmentStep(true);
      return;
    }
    for (const control of detailsStep.querySelectorAll('input, select, textarea')) {
      if (!control.reportValidity()) return;
    }
    const formData = new FormData(enrollmentForm);
    const data = Object.fromEntries(formData.entries());
    enrollmentSubmit.disabled = true;
    enrollmentBack.disabled = true;
    enrollmentSubmit.textContent = 'Enviando...';
    try {
      const documentFields = [['athlete_document_file', 'del atleta'], ['representative_document_file', 'del representante']];
      const [athleteDocument, representativeDocument] = documentFields.map(([field, label]) => {
        const file = formData.get(field);
        if (!(file instanceof File) || !file.size || file.size > 2_000_000) {
          enrollmentForm.elements[field].focus();
          throw new Error(file?.size > 2_000_000
            ? `La cédula ${label} supera el máximo de 2 MB. Selecciona un archivo más ligero.`
            : `Adjunta la cédula ${label}.`);
        }
        delete data[field];
        return file;
      });
      const header = new TextEncoder().encode(JSON.stringify({
        value: data,
        athleteSize: athleteDocument.size,
        representativeSize: representativeDocument.size,
      }));
      const headerSize = new DataView(new ArrayBuffer(4));
      headerSize.setUint32(0, header.byteLength);
      const body = new Blob([headerSize, header, athleteDocument, representativeDocument], { type: 'application/octet-stream' });
      const res = await fetch('/api/data?key=registration_upload', { method: 'POST', body });
      const result = await res.json();
      if (!res.ok || !result.success) throw new Error(result.error || 'No se pudo enviar la solicitud');
      enrollmentForm.reset();
      updateEnrollmentProfile();
      enrollmentForm.hidden = true;
      enrollmentSuccess.style.display = 'block';
      const receipt = result.email_sent ? ' Enviamos la confirmación a tu correo.' : '';
      document.getElementById('enrollmentConfirmation').textContent = `Solicitud ${result.id} recibida para ${data.athlete_name}. Te contactaremos pronto.${receipt}`;
      document.getElementById('btnCloseEnrollment').focus();
    } catch (err) {
      enrollmentError.textContent = err instanceof TypeError || err instanceof SyntaxError
        ? 'No se pudo confirmar el envío. Intenta nuevamente.'
        : err.message || 'No se pudo enviar la solicitud. Intenta nuevamente.';
    } finally {
      enrollmentSubmit.disabled = false;
      enrollmentBack.disabled = false;
      enrollmentSubmit.innerHTML = enrollmentSubmitLabel;
    }
  };

  const closeTrialModalBtn = document.getElementById("closeTrialModal");
  if (closeTrialModalBtn) {
    closeTrialModalBtn.onclick = closeTrialModal;
  }

  const trialModalOverlay = document.getElementById("trialModal");
  if (trialModalOverlay) {
    trialModalOverlay.onclick = (e) => {
      if (e.target === trialModalOverlay) closeTrialModal();
    };
    trialModalOverlay.onkeydown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeTrialModal();
        return;
      }
      if (event.key !== "Tab") return;

      const controls = [...trialModalOverlay.querySelectorAll("button, input, select, textarea")]
        .filter(control => !control.disabled && control.getClientRects().length);
      const first = controls[0];
      const last = controls.at(-1);
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !controls.includes(active))) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first?.focus();
      }
    };
  }

  // Calendar generation
  const trialCategory = document.getElementById('trialCategory');
  const trialSede = document.getElementById('trialSede');
  const trialSchedule = document.getElementById('selectedSchedule');
  function updateTrialSchedule() {
    const category = trialCategory?.value;
    if (trialSchedule) trialSchedule.textContent = category ? `Categoría ${categoryWithBirthYears(category)}: ${formatTrialTime(trialTimeForCategory(category))} · Selecciona lunes o miércoles` : 'Selecciona una categoría y un día';
    const next = document.getElementById('btnNextToForm');
    if (next) next.disabled = !(selectedDate && category && trialSede?.value);
  }
  if (trialCategory) trialCategory.onchange = updateTrialSchedule;
  if (trialSede) trialSede.onchange = updateTrialSchedule;
  function generateCalendar() {
    const container = document.getElementById("calendarContainer");
    if (!container) return;

    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();

    // Generate current month and next 2 months
    let html = '';
    for (let m = 0; m < 3; m++) {
      const currentMonth = (month + m) % 12;
      const currentYear = year + Math.floor((month + m) / 12);
      const monthName = new Date(currentYear, currentMonth, 1).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
      const firstDay = new Date(currentYear, currentMonth, 1).getDay(); // 0 = Sunday
      const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

      html += `<div class="calendar-month">
        <h4>${monthName.charAt(0).toUpperCase() + monthName.slice(1)}</h4>
        <div class="calendar-grid">
          <div class="cal-header">L</div><div class="cal-header">M</div><div class="cal-header">X</div><div class="cal-header">J</div><div class="cal-header">V</div><div class="cal-header">S</div><div class="cal-header">D</div>`;

      // Add empty cells for days before first day of month
      for (let i = 0; i < (firstDay === 0 ? 6 : firstDay - 1); i++) {
        html += '<div class="cal-day empty"></div>';
      }

      for (let d = 1; d <= daysInMonth; d++) {
        const date = new Date(currentYear, currentMonth, d);
        const dayOfWeek = date.getDay(); // 0=Sun, 1=Mon, 3=Wed
        const isMondayOrWednesday = dayOfWeek === 1 || dayOfWeek === 3;
        const isPast = date < new Date(new Date().setHours(0,0,0,0));
        const dateStr = formatDateInput(date);
        const isSelected = selectedDate === dateStr;
        html += isMondayOrWednesday && !isPast
          ? `<button type="button" class="cal-day${isSelected ? ' selected' : ''}" data-date="${dateStr}" aria-label="${formatTrialDate(dateStr)}, disponible" aria-pressed="${isSelected}">${d}</button>`
          : `<div class="cal-day disabled" data-date="${dateStr}">${d}</div>`;
      }

      html += '</div></div>';
    }

    container.innerHTML = html;

    // Add click handlers for calendar days
    container.querySelectorAll('button.cal-day').forEach(day => {
      day.onclick = () => {
        selectedDate = day.dataset.date;
        const previous = container.querySelector('.cal-day.selected');
        previous?.classList.remove('selected');
        previous?.setAttribute('aria-pressed', 'false');
        day.classList.add('selected');
        day.setAttribute('aria-pressed', 'true');
        updateTrialSchedule();
      };
    });
  }

  const btnNextToForm = document.getElementById("btnNextToForm");
  if (btnNextToForm) {
    btnNextToForm.onclick = () => {
      if (!selectedDate || !trialCategory?.value || !trialSede?.value) return;
      const timeSlot = trialTimeForCategory(trialCategory.value);
      document.getElementById("stepCalendar").style.display = 'none';
      document.getElementById("stepForm").style.display = 'block';
      document.getElementById("trialForm").dataset.category = trialCategory.value;
      document.getElementById("trialForm").dataset.timeSlot = timeSlot;
      document.getElementById("trialForm").dataset.preferredDate = selectedDate;
      const summary = document.getElementById('trialSummary');
      if (summary) summary.textContent = `Sede: ${trialSede.options[trialSede.selectedIndex].text} · ${categoryWithBirthYears(trialCategory.value)} · ${formatTrialDate(selectedDate)} · ${formatTrialTime(timeSlot)}`;
      document.getElementById("trialDetailsTitle")?.focus();
    };
  }

  const trialForm = document.getElementById("trialForm");
  const trialSubmit = trialForm?.querySelector('button[type="submit"]');
  const trialSubmitLabel = trialSubmit?.innerHTML;
  if (trialForm) {
    trialForm.onsubmit = async (e) => {
      e.preventDefault();
      const dialogVersion = trialDialogVersion;
      const formData = new FormData(trialForm);
      const data = {
        representative_name: formData.get("repName"),
        athlete_name: formData.get("athleteName"),
        athlete_age: Number(formData.get("athlete_age")),
        category: trialForm.dataset.category,
        email: formData.get("email"),
        phone: formData.get("phone"),
        sede_id: formData.get("sede_id"),
        preferred_date: trialForm.dataset.preferredDate,
        preferred_time_slot: trialForm.dataset.timeSlot,
        test_date: trialForm.dataset.preferredDate,
        test_time: trialForm.dataset.timeSlot,
        notes: formData.get('notes') || ''
      };

      if (trialSubmit) {
        trialSubmit.disabled = true;
        trialSubmit.textContent = 'Enviando...';
      }

      try {
        const res = await fetch('/api/data', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key: 'trial_requests', value: data })
        });

        const result = await res.json();
        if (dialogVersion !== trialDialogVersion) return;
        if (result.success) {
          const confirmation = document.getElementById('trialConfirmation');
          if (confirmation) {
            const receipt = result.email_sent ? ' · Confirmación enviada por correo' : '';
            confirmation.textContent = `Código: ${result.registration_code} · Atleta: ${data.athlete_name} · ${categoryWithBirthYears(data.category)} · Sede: ${trialSede?.options[trialSede.selectedIndex]?.text || data.sede_id} · Fecha: ${formatTrialDate(data.test_date)} · Hora: ${formatTrialTime(data.test_time)} · Representante: ${data.representative_name} · Teléfono: ${data.phone} · Correo: ${data.email}${receipt}`;
          }
          document.getElementById("stepForm").style.display = 'none';
          document.getElementById("modalSuccess").style.display = 'block';
          btnCloseSuccess?.focus();
        } else {
          alert('Error: ' + (result.error || 'Error al enviar solicitud'));
        }
      } catch (err) {
        if (dialogVersion !== trialDialogVersion) return;
        console.error(err);
        alert('Error de conexión. Intenta nuevamente.');
      } finally {
        if (trialSubmit && dialogVersion === trialDialogVersion) {
          trialSubmit.disabled = false;
          trialSubmit.innerHTML = trialSubmitLabel;
        }
      }
    };
  }

  const btnCloseSuccess = document.getElementById("btnCloseSuccess");
  if (btnCloseSuccess) {
    btnCloseSuccess.onclick = closeTrialModal;
  }

  function openTrialModal(opener, sedeId = '') {
    const modal = document.getElementById("trialModal");
    if (modal) {
      trialDialogVersion++;
      trialOpener = opener;
      modal.style.display = 'flex';
      document.body.style.overflow = 'hidden';
      // Reset state
      selectedDate = null;
      document.getElementById("stepCalendar").style.display = 'block';
      document.getElementById("stepForm").style.display = 'none';
      document.getElementById("modalSuccess").style.display = 'none';
      document.getElementById("btnNextToForm").disabled = true;
      if (trialCategory) trialCategory.value = '';
      trialForm?.reset();
      if (trialSede) trialSede.value = sedeId;
      trialForm.dataset.category = '';
      trialForm.dataset.timeSlot = '';
      trialForm.dataset.preferredDate = '';
      if (trialSubmit) {
        trialSubmit.disabled = false;
        trialSubmit.innerHTML = trialSubmitLabel;
      }
      updateTrialSchedule();
      generateCalendar();
      (trialSede?.value ? trialCategory : trialSede)?.focus();
    }
  }

  function closeTrialModal() {
    const modal = document.getElementById("trialModal");
    if (modal) {
      trialDialogVersion++;
      modal.style.display = 'none';
      document.body.style.overflow = '';
      const sedeId = trialOpener?.dataset.trialSede;
      const restoredOpener = trialOpener?.isConnected ? trialOpener : sedeId &&
        document.querySelector(`button[data-trial-sede="${CSS.escape(sedeId)}"]`);
      (restoredOpener || btnTrialRequest)?.focus();
    }
  }
}
