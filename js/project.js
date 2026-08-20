// Страница проекта: детальная карточка со сведениями, галереей, задачами и сотрудниками.

function getProjectId() {
  const params = new URLSearchParams(window.location.search);
  return params.get("id");
}

function metaBlock(iconLabel, label, value) {
  if (value == null || value === "") return "";
  return (
    '<div class="meta-field">' +
      '<span class="meta-field__label">' + iconLabel + " " + escapeHtml(label) + "</span>" +
      '<span class="meta-field__value">' + escapeHtml(value) + "</span>" +
    "</div>"
  );
}

function renderProjectHeader(project) {
  const statusBadge = project.statusLabel && project.statusLabel.text
    ? '<div class="status-badge" style="background:' + (project.statusLabel.color === "red" ? "var(--red)" : "var(--blue)") + '">' +
        escapeHtml(project.statusLabel.text) + "</div>"
    : "";

  const description = project.description
    ? '<p class="project-header__description">' + escapeHtml(project.description) + "</p>"
    : "";

  const deptRow = project.department
    ? (
      '<div class="project-header__dept">' +
        '<span class="project-header__dept-label">👤 Исполнитель:</span>' +
        "<span>" + escapeHtml(project.department) + "</span>" +
      "</div>"
    )
    : "";

  const progress = project.progress != null
    ? (
      '<div class="project-header__progress">' +
        '<div class="progress ' + (project.progress >= 100 ? "progress--done" : "") + '">' +
          '<span class="progress__bar"><span class="progress__fill" style="width:' + Math.max(0, Math.min(100, project.progress)) + '%"></span></span>' +
          (project.progress >= 100
            ? '<span class="progress__check">✓</span>'
            : '<span class="progress__value">' + escapeHtml(project.progress) + "%</span>") +
        "</div>" +
      "</div>"
    )
    : "";

  const cover = project.coverImage
    ? '<img class="project-header__cover" src="' + escapeHtml(project.coverImage) + '" alt="">'
    : "";

  const customer = renderEntityBlock(project.customer);

  return (
    '<div class="project-header">' +
      "<div>" +
        statusBadge +
        '<h1 class="project-header__title">' + escapeHtml(project.name || "") + "</h1>" +
        description +
        deptRow +
        '<div class="project-header__meta">' +
          metaBlock("📅", "Начало:", formatDate(project.dateStart)) +
          metaBlock("📅", "Окончание:", formatDate(project.dateEnd)) +
          metaBlock("💰", "Стоимость:", formatCost(project.cost)) +
        "</div>" +
        progress +
      "</div>" +
      '<div class="project-header__side">' + cover + customer + "</div>" +
    "</div>"
  );
}

function renderEntityBlock(entity) {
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

function renderImagesSection(images) {
  if (!images || !images.length) return "";
  const items = images
    .map((src) => '<img class="gallery__img" src="' + escapeHtml(src) + '" alt="">')
    .join("");
  return (
    '<details class="section" open>' +
      "<summary>Изображения</summary>" +
      '<div class="section__body"><div class="gallery">' + items + "</div></div>" +
    "</details>"
  );
}

function renderTasksSection(tasks) {
  if (!tasks || !tasks.length) return "";
  const rows = tasks
    .map((task) => {
      const status = task.done
        ? '<span class="task-status task-status--done">✓</span>'
        : '<span class="task-status task-status--pending"></span>';
      return "<tr><td>" + status + "</td><td>" + escapeHtml(task.name) + "</td></tr>";
    })
    .join("");
  return (
    '<details class="section" open>' +
      "<summary>Задачи проекта</summary>" +
      '<div class="section__body"><table class="data-table">' +
        "<thead><tr><th>Статус</th><th>Наименование задачи</th></tr></thead>" +
        "<tbody>" + rows + "</tbody>" +
      "</table></div>" +
    "</details>"
  );
}

function renderEmployeesSection(employees) {
  if (!employees || !employees.length) return "";
  const rows = employees
    .map((e) => "<tr><td>" + escapeHtml(e.name) + "</td><td>" + escapeHtml(e.position || "") + "</td></tr>")
    .join("");
  return (
    '<details class="section" open>' +
      "<summary>Сотрудники</summary>" +
      '<div class="section__body"><table class="data-table">' +
        "<thead><tr><th>Фамилия Имя</th><th>Должность</th></tr></thead>" +
        "<tbody>" + rows + "</tbody>" +
      "</table></div>" +
    "</details>"
  );
}

async function initProject() {
  await initHeader();

  const id = getProjectId();
  const projects = (await loadJSON("data/projects.json")) || [];
  const project = projects.find((p) => String(p.id) === String(id));

  const root = document.getElementById("project-root");
  const notFound = document.getElementById("not-found");
  const breadcrumb = document.getElementById("breadcrumb-project");

  if (!project) {
    notFound.hidden = false;
    return;
  }

  if (breadcrumb) breadcrumb.textContent = project.name || "";

  const sections = [
    renderImagesSection(project.images),
    renderTasksSection(project.tasks),
    renderEmployeesSection(project.employees),
  ].join("");

  root.insertAdjacentHTML("afterbegin", renderProjectHeader(project) + sections);
}

initProject();
