export const CATEGORIES = ["U4","U6","U8","U10","U12"];
export const normalizeCategory = category => String(category || "").trim().toUpperCase();

export function tournamentEnrollmentCategories(category) {
  const current = normalizeCategory(category);
  if (!current) return [];
  const index = CATEGORIES.indexOf(current);
  return [current, ...CATEGORIES.slice(0, Math.max(0, index)).reverse()];
}
export const CONTACT_EMAIL = "info@sportzapanama.com";
export const TRAINING_DAYS = ["Lunes","Miércoles","Viernes"];
export const FIRST_NAMES = ["Mateo","Santiago","Luca","Diego","Gabriel","Andrés","Tomás","Adrián","Bruno","Emilio","Valentina","Sofía","Camila","Isabella","Renata","Antonella","Mariana","Lucía","Paola","Giulia"];
export const LAST_NAMES = ["Rossi","Conti","Ferraro","Marino","Greco","Lombardi","Bruno","Romano","Esposito","Russo","Mancini","Gallo","Costa","Fontana","Rizzo"];
