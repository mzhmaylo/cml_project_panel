// Общие утилиты: загрузка данных, форматирование, шапка сайта (лого, графики загрузки, часы), лайтбокс.

const SVG_NS = "http://www.w3.org/2000/svg";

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

// Единая полоска прогресса — используется и на карточке, и на странице проекта.
function renderProgressBar(progressRaw) {
  if (progressRaw == null || progressRaw === "") return "";
  const progress = Math.max(0, Math.min(100, Number(progressRaw)));
  if (!isFinite(progress)) return "";
  const done = progress >= 100;
  return (
    '<div class="progress ' + (done ? "progress--done" : "") + '">' +
      '<span class="progress__bar"><span class="progress__fill" style="width:' + progress + '%"></span></span>' +
      (done
        ? '<span class="progress__check">✓</span>'
        : '<span class="progress__value">' + escapeHtml(Math.round(progress)) + "%</span>") +
    "</div>"
  );
}

// ---- Всплывающая подсказка для графиков ----

let tooltipEl = null;
function getTooltip() {
  if (!tooltipEl) {
    tooltipEl = document.createElement("div");
    tooltipEl.className = "chart-tooltip";
    document.body.appendChild(tooltipEl);
  }
  return tooltipEl;
}
function showTooltip(clientX, clientY, valueText, labelText) {
  const el = getTooltip();
  el.innerHTML = "";
  const value = document.createElement("span");
  value.className = "chart-tooltip__value";
  value.textContent = valueText;
  const label = document.createElement("span");
  label.className = "chart-tooltip__label";
  label.textContent = labelText;
  el.appendChild(value);
  el.appendChild(label);
  el.style.left = clientX + "px";
  if (clientY < 70) {
    el.style.top = clientY + 20 + "px";
    el.style.transform = "translate(-50%, 0)";
  } else {
    el.style.top = clientY - 12 + "px";
    el.style.transform = "translate(-50%, -100%)";
  }
  el.classList.add("is-visible");
}
function hideTooltip() {
  if (tooltipEl) tooltipEl.classList.remove("is-visible");
}

// ---- Мини-график загрузки (10 недель, номера недель по оси X) ----

function svgEl(tag, attrs) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  return el;
}

function renderTrendChart(points, color, caption) {
  if (!points || points.length === 0) return null;
  const sorted = [...points].sort((a, b) => a.week - b.week);

  const width = 180, height = 70;
  const padTop = 16, padRight = 32, padBottom = 16, padLeft = 4;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const values = sorted.map((p) => Number(p.value));
  let min = Math.min(...values);
  let max = Math.max(...values);
  const span = Math.max(max - min, 5);
  min = Math.max(0, min - span * 0.2);
  max = Math.min(100, max + span * 0.2);
  if (max === min) { max += 1; min -= 1; }

  const x = (i) => padLeft + (sorted.length === 1 ? plotW / 2 : (i / (sorted.length - 1)) * plotW);
  const y = (v) => padTop + plotH - ((v - min) / (max - min)) * plotH;

  const wrap = document.createElement("div");
  wrap.className = "trend-chart";

  const svg = svgEl("svg", {
    class: "trend-chart__svg",
    width: String(width),
    height: String(height),
    viewBox: "0 0 " + width + " " + height,
  });

  // baseline
  svg.appendChild(svgEl("line", {
    x1: padLeft, y1: padTop + plotH, x2: padLeft + plotW, y2: padTop + plotH,
    stroke: "var(--border)", "stroke-width": "1",
  }));

  // area fill
  const areaPoints = sorted.map((p, i) => x(i) + "," + y(p.value)).join(" ");
  const areaPath = "M" + padLeft + "," + (padTop + plotH) + " L" + areaPoints + " L" + (padLeft + plotW) + "," + (padTop + plotH) + " Z";
  svg.appendChild(svgEl("path", { d: areaPath, fill: color, opacity: "0.1", stroke: "none" }));

  // line
  const linePoints = sorted.map((p, i) => x(i) + "," + y(p.value)).join(" ");
  svg.appendChild(svgEl("polyline", {
    points: linePoints, fill: "none", stroke: color, "stroke-width": "2",
    "stroke-linejoin": "round", "stroke-linecap": "round",
  }));

  // week ticks: first, middle, last
  const tickIdx = sorted.length > 1
    ? [0, Math.round((sorted.length - 1) / 2), sorted.length - 1]
    : [0];
  [...new Set(tickIdx)].forEach((i) => {
    const t = svgEl("text", {
      x: x(i), y: height - 3, "text-anchor": i === 0 ? "start" : (i === sorted.length - 1 ? "end" : "middle"),
      "font-size": "9", fill: "var(--text-faint)",
    });
    t.textContent = "нед. " + sorted[i].week;
    svg.appendChild(t);
  });

  // endpoint marker + direct label (value at the end)
  const last = sorted[sorted.length - 1];
  const lx = x(sorted.length - 1), ly = y(last.value);
  svg.appendChild(svgEl("circle", { cx: lx, cy: ly, r: "5", fill: color, stroke: "var(--surface)", "stroke-width": "2" }));
  const labelEl = svgEl("text", {
    x: Math.min(lx + 6, width - 2), y: ly + 3, "text-anchor": lx + 24 > width ? "end" : "start",
    "font-size": "12", "font-weight": "700", fill: "var(--text)",
  });
  labelEl.textContent = Math.round(last.value) + "%";
  svg.appendChild(labelEl);

  // hover: crosshair + tooltip snapping to nearest point
  const crosshair = svgEl("line", {
    x1: "0", y1: padTop, x2: "0", y2: padTop + plotH,
    stroke: "var(--text-faint)", "stroke-width": "1", opacity: "0", "pointer-events": "none",
  });
  svg.appendChild(crosshair);
  const hoverDot = svgEl("circle", { r: "4", fill: color, stroke: "var(--surface)", "stroke-width": "2", opacity: "0", "pointer-events": "none" });
  svg.appendChild(hoverDot);

  const hitRect = svgEl("rect", {
    x: padLeft, y: "0", width: plotW, height: height, fill: "transparent",
  });
  hitRect.addEventListener("pointermove", (e) => {
    const rect = svg.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    let idx = Math.round(((relX - padLeft) / plotW) * (sorted.length - 1));
    idx = Math.max(0, Math.min(sorted.length - 1, idx));
    const p = sorted[idx];
    crosshair.setAttribute("x1", x(idx));
    crosshair.setAttribute("x2", x(idx));
    crosshair.setAttribute("opacity", "1");
    hoverDot.setAttribute("cx", x(idx));
    hoverDot.setAttribute("cy", y(p.value));
    hoverDot.setAttribute("opacity", "1");
    showTooltip(e.clientX, rect.top, Math.round(p.value) + "%", "нед. " + p.week);
  });
  hitRect.addEventListener("pointerleave", () => {
    crosshair.setAttribute("opacity", "0");
    hoverDot.setAttribute("opacity", "0");
    hideTooltip();
  });
  svg.appendChild(hitRect);

  wrap.appendChild(svg);
  const cap = document.createElement("span");
  cap.className = "trend-chart__caption";
  cap.textContent = caption;
  wrap.appendChild(cap);

  return wrap;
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
  const chartsEl = document.getElementById("header-charts");
  if (chartsEl) {
    const compute = renderTrendChart(load.compute, "var(--teal)", "Ресурсы");
    const employees = renderTrendChart(load.employees, "var(--accent)", "Сотрудники");
    if (compute) chartsEl.appendChild(compute);
    if (employees) chartsEl.appendChild(employees);
  }

  startClock("clock");
}

// ---- Лайтбокс для галереи изображений проекта ----

function initLightbox() {
  const overlay = document.getElementById("lightbox");
  const img = document.getElementById("lightbox-img");
  const closeBtn = document.getElementById("lightbox-close");
  if (!overlay || !img) return;

  function open(src) {
    img.src = src;
    overlay.hidden = false;
  }
  function close() {
    overlay.hidden = true;
    img.src = "";
  }

  document.addEventListener("click", (e) => {
    const btn = e.target.closest(".gallery__img-btn");
    if (btn) { e.preventDefault(); open(btn.dataset.src); }
  });
  closeBtn?.addEventListener("click", close);
  overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !overlay.hidden) { close(); e.stopImmediatePropagation(); }
  });
}
