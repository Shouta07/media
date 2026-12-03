
const lang = new URLSearchParams(location.search).get("lang");
if (lang === "zh-TW" && location.pathname !== "/tenten/zh-tw/") {
  location.replace("/tenten/zh-tw/" + location.hash);
}

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/tenten/sw.js").catch(() => {});
}

const installButton = document.querySelector("[data-install]");
window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  installButton.hidden = false;
  installButton.onclick = async () => {
    installButton.hidden = true;
    await event.prompt();
  };
});
window.addEventListener("appinstalled", () => { installButton.hidden = true; });

const labels = document.body.dataset;
const status = document.querySelector("[data-status]");
for (const button of document.querySelectorAll("button[data-save]")) {
  const key = "mukashi:saved:" + button.dataset.save;
  const update = saved => {
    button.textContent = saved ? labels.saved : labels.save;
    button.setAttribute("aria-pressed", String(saved));
  };
  try {
    update(localStorage.getItem(key) === "1");
    button.hidden = false;
  } catch {
    continue;
  }
  button.addEventListener("click", () => {
    try {
      const saved = localStorage.getItem(key) !== "1";
      if (saved) localStorage.setItem(key, "1");
      else localStorage.removeItem(key);
      update(saved);
      status.textContent = saved ? labels.savedStatus : labels.removed;
    } catch {
      status.textContent = labels.storageError;
    }
  });
}

const planner = document.querySelector("[data-planner]");
if (planner) {
  const controls = planner.querySelector(".planner-filters");
  const buttons = controls.querySelectorAll("button[data-filter]");
  const cards = planner.querySelectorAll("article[data-duration]");
  controls.hidden = false;
  for (const button of buttons) {
    button.addEventListener("click", () => {
      const duration = button.dataset.filter;
      for (const candidate of buttons) {
        candidate.setAttribute("aria-pressed", String(candidate === button));
      }
      for (const card of cards) {
        card.hidden = duration !== "all" && card.dataset.duration !== duration;
      }
    });
  }
}
