// Главная страница: сетка карточек проектов.

function metaField(iconLabel, label, value) {
  if (value == null || value === "") return "";
  return (
    '<div class="meta-field">' +
      '<span class="meta-field__label">' + iconLabel + " " + escapeHtml(label) + "</span>" +
      '<span class="meta-field__value">' + escapeHtml(value) + "</span>" +
    "</div>"
  );
}

function renderProgress(progress) {
  if (progress == null) return "";
  const done = progress >= 100;
  return (
    '<div class="progress ' + (done ? "progress--done" : "") + '">' +
      '<span class="progress__bar"><span class="progress__fill" style="width:' + Math.max(0, Math.min(100, progress)) + '%"></span></span>' +
      (done
        ? '<span class="progress__check">✓</span>'
        : '<span class="progress__value">' + escapeHtml(progress) + "%</span>") +
    "</div>"
  );
}

function renderEntityRow(entity) {
  if (!entity || !entity.name) return "";
  const logo = entity.logo
    ? '<img class="entity-row__logo" src="' + escapeHtml(entity.logo) + '" alt="">'
    : "";
  return (
    '<div class="entity-row">' + logo +
      '<span class="entity-row__text">' + escapeHtml(entity.name) + "</span>" +
    "</div>"
  );
}

function renderCard(project) {
  const card = document.createElement("a");
  card.className = "card";
  card.href = "project.html?id=" + encodeURIComponent(project.id);

  const imageBlock = project.coverImage
    ? (
      '<div class="card__image-wrap">' +
        '<img class="card__image" src="' + escapeHtml(project.coverImage) + '" alt="">' +
      "</div>"
    )
    : "";

  const deptRow = project.department
    ? (
      '<div class="dept-row">' +
        '<span class="dept-row__label">👤 Исполнитель:</span> ' + escapeHtml(project.department) +
      "</div>"
    )
    : "";

  card.innerHTML =
    imageBlock +
    '<div class="card__body">' +
      renderProgress(project.progress) +
      '<div class="card__meta">' +
        metaField("📅", "Начало:", formatDate(project.dateStart)) +
        metaField("📅", "Окончание:", formatDate(project.dateEnd)) +
        metaField("💰", "Стоимость:", formatCost(project.cost)) +
      "</div>" +
      '<div class="card__title">' + escapeHtml(project.name || "") + "</div>" +
      renderEntityRow(project.customer) +
      deptRow +
    "</div>";

  return card;
}

async function initMain() {
  await initHeader();

  const projects = (await loadJSON("data/projects.json")) || [];
  const grid = document.getElementById("cards-grid");
  const emptyState = document.getElementById("empty-state");

  if (!projects.length) {
    emptyState.hidden = false;
    return;
  }

  const sorted = [...projects].sort((a, b) => (a.id ?? 0) - (b.id ?? 0));
  sorted.forEach((project) => grid.appendChild(renderCard(project)));
}

initMain();
