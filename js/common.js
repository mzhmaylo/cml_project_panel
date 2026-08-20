// Общие утилиты: загрузка данных, форматирование, шапка сайта (лого, индикаторы, часы).

async function loadJSON(path) {
  try {
    const res = await fetch(path, { cache: "no-store" });
    if (!res.ok) return null;
    return await res.json();
  } catch (e) {
    console.error("Не удалось загрузить " + path, e);
    return null;
  }
}

function escapeHtml(value) {
  const div = document.createElement("div");
  div.textContent = value == null ? "" : String(value);
  return div.innerHTML;
}

function formatDate(isoDate) {
  if (!isoDate) return "";
  const d = new Date(isoDate);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function formatCost(value) {
  if (value == null || value === "") return "";
  const num = Number(value);
  if (isNaN(num)) return "";
  return num.toLocaleString("ru-RU") + " ₽";
}

function startClock(elId) {
  const el = document.getElementById(elId);
  if (!el) return;
  const tick = () => {
    el.textContent = new Date().toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
  };
  tick();
  setInterval(tick, 15000);
}

function renderIndicator(container, cls, label, points) {
  if (!points || points.length === 0) return;
  const sorted = [...points].sort((a, b) => new Date(a.date) - new Date(b.date));
  const value = sorted[sorted.length - 1].value;
  const wrap = document.createElement("div");
  wrap.className = "indicator " + cls;
  wrap.innerHTML =
    '<span class="indicator__label">' + escapeHtml(label) + '</span>' +
    '<span class="indicator__bar"><span class="indicator__fill" style="width:' + Math.max(0, Math.min(100, value)) + '%"></span></span>' +
    '<span class="indicator__value">' + escapeHtml(value) + '%</span>';
  container.appendChild(wrap);
}

async function initHeader() {
  const config = (await loadJSON("data/config.json")) || {};
  const logoEl = document.getElementById("org-logo");
  const nameEl = document.getElementById("org-name");
  if (config.orgLogo && logoEl) {
    logoEl.src = config.orgLogo;
    logoEl.alt = config.orgName || "";
    logoEl.hidden = false;
  }
  if (nameEl) nameEl.textContent = config.orgName || "";

  const load = (await loadJSON("data/load.json")) || {};
  const indicators = document.getElementById("indicators");
  if (indicators) {
    renderIndicator(indicators, "indicator--employees", "Загрузка сотрудников", load.employees);
    renderIndicator(indicators, "indicator--compute", "Загрузка вычислительных мощностей", load.compute);
  }

  startClock("clock");
}
