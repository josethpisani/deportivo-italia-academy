import { CATEGORIES } from "./constants.js";

const panamaDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Panama", year: "numeric", month: "2-digit", day: "2-digit"
});

export function registrationProfile(birthDate, now = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return null;
  const parsed = new Date(`${birthDate}T00:00:00Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== birthDate) return null;

  const parts = Object.fromEntries(panamaDate.formatToParts(now).map(({ type, value }) => [type, value]));
  const seasonYear = Number(parts.year);
  const birthYear = Number(birthDate.slice(0, 4));
  const age = seasonYear - birthYear - Number(`${parts.month}-${parts.day}` < birthDate.slice(5));
  if (age < 0 || age > 18) return null;

  const category = CATEGORIES.find(category => {
    const firstBirthYear = seasonYear - Number(category.slice(1));
    return birthYear === firstBirthYear || birthYear === firstBirthYear + 1;
  }) || "";
  return age >= 3 || category ? { age, category } : null;
}

export function registrationCategoryOptions(category) {
  return CATEGORIES.slice(Math.max(0, CATEGORIES.indexOf(category)));
}

export const registrationFields = [
  ["athlete_document", "Número de cédula del jugador"],
  ["gender", "Género", ["Masculino", "Femenino"]],
  ["birth_date", "Fecha de nacimiento", "date"],
  ["address", "Dirección física"],
  ["school", "Colegio"],
  ["shirt_size", "Talla de camiseta", ["4", "6", "8", "10", "12", "14", "16"]],
  ["shorts_size", "Talla de pantalón", ["4", "6", "8", "10", "12", "14", "16"]],
  ["referred_by", "Referido por (nombre de persona o red social)", "text", false],
];
