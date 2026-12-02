import { state } from "./state.js";
import { CONTACT_EMAIL, categoryWithBirthYears } from "./constants.js";

function parseLocalDate(dateString) {
  const [year, month, day] = String(dateString).split('-').map(Number);
  return new Date(year, month - 1, day);
}

function formatDateInput(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function attachPublicEvents() {
  let selectedDate = null;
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
  if (btnTrialRequest) {
    btnTrialRequest.onclick = () => {
      openTrialModal();
    };
  }

  const btnEnrollmentRequest = document.getElementById("btnEnrollmentRequest");
  const enrollmentModal = document.getElementById("enrollmentModal");
  const enrollmentForm = document.getElementById("enrollmentForm");
  const closeEnrollment = () => { if (enrollmentModal) enrollmentModal.style.display = 'none'; document.body.style.overflow = ''; };
  if (btnEnrollmentRequest && enrollmentModal) btnEnrollmentRequest.onclick = () => { enrollmentModal.style.display = 'flex'; document.body.style.overflow = 'hidden'; };
  document.getElementById('closeEnrollmentModal')?.addEventListener('click', closeEnrollment);
  document.getElementById('btnCloseEnrollment')?.addEventListener('click', closeEnrollment);
  enrollmentModal?.addEventListener('click', e => { if (e.target === enrollmentModal) closeEnrollment(); });
  if (enrollmentForm) enrollmentForm.onsubmit = async (e) => {
    e.preventDefault();
    const formData = new FormData(enrollmentForm);
    const data = Object.fromEntries(formData.entries());
    data.athlete_age = Number(data.athlete_age);
    const button = enrollmentForm.querySelector('button[type="submit"]');
    if (button) { button.disabled = true; button.textContent = 'Enviando...'; }
    try {
      const documentFields = [['athlete_document_file', 'del atleta'], ['representative_document_file', 'del representante']];
      const [athleteDocument, representativeDocument] = documentFields.map(([field, label]) => {
        const file = formData.get(field);
        if (!(file instanceof File) || !file.size) throw new Error(`Adjunta la cédula ${label}.`);
        if (file.size > 2_000_000) throw new Error(`La cédula ${label} supera el máximo de 2 MB.`);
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
      enrollmentForm.style.display = 'none';
      document.getElementById('enrollmentSuccess').style.display = 'block';
      const receipt = result.email_sent ? ' Enviamos la confirmación a tu correo.' : '';
      document.getElementById('enrollmentConfirmation').textContent = `Solicitud ${result.id} recibida para ${data.athlete_name}. Te contactaremos pronto.${receipt}`;
    } catch (err) {
      alert(err.message || 'No se pudo enviar la solicitud. Intenta nuevamente.');
    } finally {
      if (button) { button.disabled = false; button.textContent = 'Enviar solicitud de inscripción'; }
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
  }

  // Calendar generation
  const categoryTime = { U4: '16:30', U6: '16:30', U8: '17:00', U10: '17:00', U12: '17:00' };
  const trialCategory = document.getElementById('trialCategory');
  const trialSede = document.getElementById('trialSede');
  const trialSchedule = document.getElementById('selectedSchedule');
  function updateTrialSchedule() {
    const category = trialCategory?.value;
    const time = categoryTime[category];
    if (trialSchedule) trialSchedule.textContent = category && time ? `Categoría ${categoryWithBirthYears(category)}: ${time === '16:30' ? '4:30 PM' : '5:00 PM'} · Selecciona lunes o miércoles` : 'Selecciona una categoría y un día';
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
        const isSelected = selectedDate && selectedDate.getTime() === date.getTime();

        let classes = 'cal-day';
        if (!isMondayOrWednesday || isPast) {
          classes += ' disabled';
        } else if (isSelected) {
          classes += ' selected';
        }

        const dateStr = formatDateInput(date);
        html += `<div class="${classes}" data-date="${dateStr}" ${isMondayOrWednesday && !isPast ? 'tabindex="0"' : ''}>${d}</div>`;
      }

      html += '</div></div>';
    }

    container.innerHTML = html;

    // Add click handlers for calendar days
    container.querySelectorAll('.cal-day:not(.disabled):not(.empty)').forEach(day => {
      day.onclick = () => {
        selectedDate = parseLocalDate(day.dataset.date);
        // Remove previous selection
        container.querySelectorAll('.cal-day.selected').forEach(d => d.classList.remove('selected'));
        day.classList.add('selected');
        updateTrialSchedule();
      };
      // Keyboard support
      day.onkeydown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          day.click();
        }
      };
    });
  }

  const btnNextToForm = document.getElementById("btnNextToForm");
  if (btnNextToForm) {
    btnNextToForm.onclick = () => {
      if (!selectedDate || !trialCategory?.value || !trialSede?.value) return;
      const timeSlot = categoryTime[trialCategory.value];
      document.getElementById("stepCalendar").style.display = 'none';
      document.getElementById("stepForm").style.display = 'block';
      document.getElementById("trialForm").dataset.category = trialCategory.value;
      document.getElementById("trialForm").dataset.timeSlot = timeSlot;
      document.getElementById("trialForm").dataset.preferredDate = formatDateInput(selectedDate);
      const summary = document.getElementById('trialSummary');
      if (summary) summary.textContent = `Sede: ${trialSede.options[trialSede.selectedIndex].text} · ${trialCategory.value} · ${selectedDate.toLocaleDateString('es-PA')} · ${timeSlot === '16:30' ? '4:30 PM' : '5:00 PM'}`;
    };
  }

  const trialForm = document.getElementById("trialForm");
  if (trialForm) {
    trialForm.onsubmit = async (e) => {
      e.preventDefault();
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

      const submitBtn = trialForm.querySelector('button[type="submit"]');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Enviando...';
      }

      try {
        const res = await fetch('/api/data', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key: 'trial_requests', value: data })
        });

        const result = await res.json();
        if (result.success) {
          const confirmation = document.getElementById('trialConfirmation');
          if (confirmation) {
            const receipt = result.email_sent ? ' · Confirmación enviada por correo' : '';
            confirmation.textContent = `Código: ${result.registration_code} · Atleta: ${data.athlete_name} · ${categoryWithBirthYears(data.category)} · Sede: ${trialSede?.options[trialSede.selectedIndex]?.text || data.sede_id} · Fecha: ${data.test_date} · Hora: ${data.test_time === '16:30' ? '4:30 PM' : '5:00 PM'} · Representante: ${data.representative_name} · Teléfono: ${data.phone} · Correo: ${data.email}${receipt}`;
          }
          document.getElementById("stepForm").style.display = 'none';
          document.getElementById("modalSuccess").style.display = 'block';
        } else {
          alert('Error: ' + (result.error || 'Error al enviar solicitud'));
        }
      } catch (err) {
        console.error(err);
        alert('Error de conexión. Intenta nuevamente.');
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Enviar Solicitud';
        }
      }
    };
  }

  const btnCloseSuccess = document.getElementById("btnCloseSuccess");
  if (btnCloseSuccess) {
    btnCloseSuccess.onclick = closeTrialModal;
  }

  function openTrialModal() {
    const modal = document.getElementById("trialModal");
    if (modal) {
      modal.style.display = 'flex';
      document.body.style.overflow = 'hidden';
      // Reset state
      selectedDate = null;
      document.getElementById("stepCalendar").style.display = 'block';
      document.getElementById("stepForm").style.display = 'none';
      document.getElementById("modalSuccess").style.display = 'none';
      document.getElementById("btnNextToForm").disabled = true;
      if (trialCategory) trialCategory.value = '';
      if (trialSede) trialSede.value = '';
      trialForm?.reset();
      trialForm.dataset.category = '';
      trialForm.dataset.timeSlot = '';
      trialForm.dataset.preferredDate = '';
      updateTrialSchedule();
      generateCalendar();
    }
  }

  function closeTrialModal() {
    const modal = document.getElementById("trialModal");
    if (modal) {
      modal.style.display = 'none';
      document.body.style.overflow = '';
    }
  }
}
