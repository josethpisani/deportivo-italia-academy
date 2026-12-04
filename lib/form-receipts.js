import nodemailer from "nodemailer";
import { CONTACT_EMAIL, CONTACT_WHATSAPP_URL, categoryWithBirthYears } from "../js/constants.js";
import { formatTrialDate, formatTrialTime } from "../js/trial-date-time.js";

const sender = "deportivoitaliaacademypty@gmail.com";
const academyLogo = "https://deportivo-italia-academy.vercel.app/img/logo-deportivoitalia.png";
const mailbox = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i;
const htmlEntities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => htmlEntities[character]);
}

export function validReceiptEmail(email) {
  return typeof email === "string" && email.length <= 254 && mailbox.test(email);
}

export async function sendFormReceipt({
  kind, email, athlete, branch, category, reference, date, time, portalUrl, firstAccess
}, createTransport = nodemailer.createTransport) {
  const password = process.env.FORM_SMTP_APP_PASSWORD?.replace(/\s+/g, "");
  if (!password) return false;

  const isTrial = kind === "trial";
  const isAccepted = kind === "registration_accepted";
  const form = isTrial ? "práctica de prueba" : "inscripción de atleta";
  const title = isAccepted ? "Inscripción confirmada" : isTrial ? "Práctica de prueba" : "Inscripción de atleta";
  const message = isAccepted
    ? "La academia aceptó la inscripción del atleta. Aquí tienes el resumen."
    : "Gracias por completar el formulario. Estos son los datos que registramos.";
  let nextStep = "El equipo de la academia revisará tu solicitud de inscripción y se pondrá en contacto contigo.";
  if (isTrial) nextStep = "La academia revisará tu solicitud. Te esperamos con un suéter azul o blanco y ropa adecuada para la práctica. Cualquier duda, comunícate a nuestro WhatsApp.";
  if (isAccepted) {
    nextStep = "Si necesitas ayuda con el acceso al Portal de Padres, comunícate con la academia.";
    if (portalUrl) nextStep = firstAccess
      ? "Crea tu contraseña con el mismo correo que registraste. Tu enlace de primer acceso vence en 48 horas. Si recibiste varios enlaces de primer acceso, usa el más reciente."
      : "Ingresa al Portal de Padres con tu cuenta habitual para ver la ficha del atleta.";
  }
  const actionUrl = isTrial ? CONTACT_WHATSAPP_URL : portalUrl;
  const actionLabel = isTrial ? "Escríbenos por WhatsApp" : firstAccess ? "Crear mi contraseña" : "Entrar al Portal de Padres";
  const details = [
    ["Número de solicitud", reference],
    ["Atleta", athlete],
    ["Sede", branch],
    ["Categoría", category ? categoryWithBirthYears(category) : "Por asignar por la academia"],
    ...(isTrial ? [["Fecha solicitada", formatTrialDate(date)], ["Hora solicitada (Panamá)", formatTrialTime(time)]] : [])
  ];
  const rows = details.map(([label, value]) => `
    <tr>
      <th scope="row" align="left" valign="top" style="padding:10px 12px;border-bottom:1px solid #dfe7f1;font-size:14px;color:#344761">${label}</th>
      <td valign="top" style="padding:10px 12px;border-bottom:1px solid #dfe7f1;font-size:14px;color:#101f35;overflow-wrap:anywhere;word-break:break-word">${escapeHtml(value)}</td>
    </tr>`).join("");
  const transport = createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user: sender, pass: password },
    disableFileAccess: true,
    disableUrlAccess: true
  });
  const recipient = email.toLowerCase();
  const copies = isAccepted ? [] : [...new Set([CONTACT_EMAIL.toLowerCase(), sender])].filter(address => address !== recipient);
  const result = await transport.sendMail({
    from: { name: "Deportivo Italia Academy", address: sender },
    to: { name: "", address: email },
    ...(copies.length ? { bcc: copies } : {}),
    subject: isAccepted ? `Inscripción confirmada · ${reference}` : `Recibimos tu solicitud de ${form} · ${reference}`,
    text: [
      "Hola,",
      "",
      isAccepted ? message : `Recibimos tu solicitud de ${form} en Deportivo Italia Academy.`,
      "",
      ...details.map(([label, value]) => `${label}: ${value}`),
      "",
      nextStep,
      ...(actionUrl ? [`${actionLabel}: ${actionUrl}`] : []),
      "",
      "Deportivo Italia Academy"
    ].join("\n"),
    html: `<!doctype html>
<html lang="es">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background-color:#edf2f8;color:#101f35;font-family:Arial,sans-serif">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#edf2f8">
    <tr><td align="center" style="padding:24px 12px">
      <!--[if mso]><table role="presentation" width="600" align="center" cellpadding="0" cellspacing="0"><tr><td><![endif]-->
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#ffffff" style="max-width:600px">
        <tr><td align="center" bgcolor="#10284a" style="padding:24px;color:#ffffff">
          <img src="${academyLogo}" width="78" alt="Escudo de Deportivo Italia Academy" style="display:block;width:78px;height:auto;margin:0 auto 12px;border:0;color:#ffffff">
          <p style="margin:0;font-size:17px;font-weight:bold">Deportivo Italia Academy</p>
        </td></tr>
        <tr><td style="padding:28px 20px">
          <p style="margin:0 0 8px;color:#22614c;font-size:14px;font-weight:bold">${isAccepted ? "Solicitud aceptada" : "Solicitud recibida"}</p>
          <h1 style="margin:0 0 12px;font-size:28px;line-height:1.2;color:#10284a">${title}</h1>
          <p style="margin:0 0 20px;font-size:16px;line-height:1.5">${message}</p>
          <table aria-label="Datos de la solicitud" width="100%" cellspacing="0" cellpadding="0" bgcolor="#f3f6fa">${rows}</table>
          <h2 style="margin:24px 0 6px;color:#10284a;font-size:17px">Qué sigue</h2>
          <p style="margin:0;font-size:15px;line-height:1.5">${nextStep}</p>
          ${actionUrl ? `<p style="margin:14px 0 0;font-size:15px"><a href="${escapeHtml(actionUrl)}" style="display:inline-block;background:#22614c;color:#fff;font-weight:bold;text-decoration:none;padding:12px 16px;border-radius:6px">${actionLabel}</a></p>` : ""}
        </td></tr>
      </table>
      <!--[if mso]></td></tr></table><![endif]-->
    </td></tr>
  </table>
</body>
</html>`,
    signal: AbortSignal.timeout(9000)
  });
  const smtpAccepted = new Set(result.accepted.map(address => address.toLowerCase()));
  if (copies.some(address => !smtpAccepted.has(address))) {
    console.warn("[Form receipt] SMTP did not accept all internal copies", kind, reference);
  }
  return smtpAccepted.has(recipient);
}
