import { loadSedes, loadSiteContent } from "./api.js";
import { loadNews, renderNews } from "./news.js";
import { attachPublicEvents } from "./public-events.js";
import { state } from "./state.js";
import { renderFloatingSocialLinks, renderPublicHome } from "./views/public-home.js";

const app = document.getElementById("app");
app.className = "public-site";
app.innerHTML = renderPublicHome() + renderFloatingSocialLinks();
attachPublicEvents();

async function refreshSedes() {
  await loadSedes();
  const updated = document.createElement("template");
  updated.innerHTML = renderPublicHome();
  document.getElementById("sedes")?.replaceWith(updated.content.querySelector("#sedes"));

  for (const id of ["trialSede", "enrollSede"]) {
    const select = document.getElementById(id);
    const selection = select.value;
    select.replaceChildren(...updated.content.querySelector(`#${id}`).children);
    if (Array.from(select.options).some(option => option.value === selection)) select.value = selection;
  }
}

async function refreshContent() {
  await loadSiteContent();
  const updated = document.createElement("template");
  updated.innerHTML = renderPublicHome();
  for (const selector of [".hero-title", ".hero-subtitle", ".btn-hero-primary", "#nosotros"]) {
    app.querySelector(selector).innerHTML = updated.content.querySelector(selector).innerHTML;
  }
}

let newsRequest;
async function refreshNews() {
  if (newsRequest) return;
  newsRequest = loadNews();
  try {
    await newsRequest;
    if (!state.academyRevealed) document.getElementById("noticias").outerHTML = renderNews();
  } catch (error) {
    console.warn("No se pudieron cargar las noticias.", error);
  } finally {
    newsRequest = null;
  }
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") void refreshNews();
});
void refreshSedes();
void refreshContent();
void refreshNews();
