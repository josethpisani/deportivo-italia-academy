export const CATEGORIES = ["U4","U6","U8","U10","U12","U14"];
export const normalizeCategory = category => String(category || "").trim().toUpperCase();
const seasonYearFormat = new Intl.DateTimeFormat("es-PA", { year: "numeric", timeZone: "America/Panama" });

export function currentSeasonYear(date = new Date()) {
  return Number(seasonYearFormat.format(date));
}

export function categoryWithBirthYears(category, date = new Date()) {
  const normalized = normalizeCategory(category);
  if (!CATEGORIES.includes(normalized)) return category;
  const firstBirthYear = currentSeasonYear(date) - Number(normalized.slice(1));
  return `${normalized} (${firstBirthYear}-${firstBirthYear + 1})`;
}

export function tournamentEnrollmentCategories(category) {
  const current = normalizeCategory(category);
  if (!current) return [];
  const index = CATEGORIES.indexOf(current);
  return [current, ...CATEGORIES.slice(0, Math.max(0, index)).reverse()];
}
export const CONTACT_EMAIL = "info@sportzapanama.com";
export const CONTACT_WHATSAPP_URL = "https://wa.me/50764311299";
export const TRAINING_DAYS = ["Lunes","Miércoles","Viernes"];
export const FIRST_NAMES = ["Mateo","Santiago","Luca","Diego","Gabriel","Andrés","Tomás","Adrián","Bruno","Emilio","Valentina","Sofía","Camila","Isabella","Renata","Antonella","Mariana","Lucía","Paola","Giulia"];
export const LAST_NAMES = ["Rossi","Conti","Ferraro","Marino","Greco","Lombardi","Bruno","Romano","Esposito","Russo","Mancini","Gallo","Costa","Fontana","Rizzo"];
