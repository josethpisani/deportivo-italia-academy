import nodemailer from "nodemailer";

const sender = "deportivoitaliaacademypty@gmail.com";
const mailbox = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i;

export function validReceiptEmail(email) {
  return typeof email === "string" && email.length <= 254 && mailbox.test(email);
}

export async function sendFormReceipt({ kind, email, athlete, branch, category, reference, date, time }) {
  const password = process.env.FORM_SMTP_APP_PASSWORD?.replace(/\s+/g, "");
  if (!password) return false;

  const isTrial = kind === "trial";
  const form = isTrial ? "práctica de prueba" : "inscripción de atleta";
  const transport = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user: sender, pass: password },
    disableFileAccess: true,
    disableUrlAccess: true
  });
  await transport.sendMail({
    from: { name: "Deportivo Italia Academy", address: sender },
    to: { name: "", address: email },
    subject: `Recibimos tu solicitud de ${form} · ${reference}`,
    text: [
      "Hola,",
      "",
      `Recibimos tu solicitud de ${form} en Deportivo Italia Academy.`,
      "",
      `Número de solicitud: ${reference}`,
      `Atleta: ${athlete}`,
      `Sede: ${branch}`,
      `Categoría: ${category}`,
      ...(isTrial ? [`Fecha solicitada: ${date}`, `Hora solicitada (Panamá): ${time}`] : []),
      "",
      isTrial ? "El equipo de la academia revisará la solicitud y te contactará para confirmar la práctica."
        : "Tu solicitud está pendiente de revisión. El equipo de la academia se pondrá en contacto contigo.",
      "",
      "Deportivo Italia Academy"
    ].join("\n"),
    signal: AbortSignal.timeout(9000)
  });
  return true;
}
