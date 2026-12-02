export const MAX_TRIAL_AGE = 14;

const trialDateFormat = new Intl.DateTimeFormat("es-PA", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export function formatTrialDate(date) {
  return trialDateFormat.format(new Date(`${date}T00:00:00Z`)).replace(",", "");
}

export function formatTrialTime(time) {
  const [hour, minute] = time.split(":").map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour < 12 ? "a. m." : "p. m."}`;
}

export function trialTimeForCategory(category) {
  return category === "U4" || category === "U6" ? "16:30" : "17:00";
}
