// Главная страница: сетка карточек проектов + модалка с деталями проекта поверх неё.

function metaField(iconLabel, label, value) {
  if (value == null || value === "") return "";
  return (
    '<div class="meta-field">' +
      '<span class="meta-field__label">' + iconLabel + " " + escapeHtml(label) + "</span>" +
      '<span class="meta-field__value">' + escapeHtml(value) + "</span>" +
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
  card.href = "?id=" + encodeURIComponent(project.id);
  card.dataset.projectId = project.id;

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
      renderProgressBar(project.progress) +
      '<div class="card__meta">' +
        metaField("📅", "Начало:", formatDate(project.dateStart)) +
        metaField("📅", "Окончание:", formatDate(project.dateEnd)) +
        metaField("💰", "Стоимость:", formatCost(project.cost)) +
      "</div>" +
      '<div class="card__title">' + escapeHtml(project.name || "") + "</div>" +
      renderEntityRow(project.customer) +
      deptRow +
    "</div>";

  card.addEventListener("click", (e) => {
    e.preventDefault();
    openProjectModal(project.id);
  });

  return card;
}

let projectsCache = [];

function openProjectModal(id, { push = true } = {}) {
  const project = projectsCache.find((p) => String(p.id) === String(id));
  const modal = document.getElementById("project-modal");
  const root = document.getElementById("project-view-root");
  if (!modal || !root) return;

  root.innerHTML = project
    ? buildProjectViewHTML(project)
    : '<p class="empty-state">Проект не найден.</p>';

  modal.hidden = false;
  document.body.style.overflow = "hidden";
  modal.scrollTop = 0;

  if (push) history.pushState({ projectId: id }, "", "?id=" + encodeURIComponent(id));
}

function closeProjectModal() {
  const modal = document.getElementById("project-modal");
  if (!modal || modal.hidden) return;
  history.back();
}

function forceCloseProjectModal() {
  const modal = document.getElementById("project-modal");
  if (!modal) return;
  modal.hidden = true;
  document.body.style.overflow = "";
}

function initModalRouting() {
  const modal = document.getElementById("project-modal");
  const closeBtn = document.getElementById("modal-close");
  if (!modal) return;

  closeBtn?.addEventListener("click", closeProjectModal);
  modal.addEventListener("click", (e) => { if (e.target === modal) closeProjectModal(); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modal.hidden) closeProjectModal();
  });

  window.addEventListener("popstate", () => {
    const id = new URLSearchParams(location.search).get("id");
    if (id) openProjectModal(id, { push: false });
    else forceCloseProjectModal();
  });

  const initialId = new URLSearchParams(location.search).get("id");
  if (initialId) {
    history.replaceState({}, "", location.pathname);
    openProjectModal(initialId, { push: true });
  }
}

async function initMain() {
  await initHeader();
  initLightbox();

  const projects = (await loadJSON("data/projects.json")) || [];
  projectsCache = projects;

  const grid = document.getElementById("cards-grid");
  const emptyState = document.getElementById("empty-state");

  if (!projects.length) {
    emptyState.hidden = false;
  } else {
    const sorted = [...projects].sort((a, b) => (a.id ?? 0) - (b.id ?? 0));
    sorted.forEach((project) => grid.appendChild(renderCard(project)));
  }

  initModalRouting();
}

initMain();
