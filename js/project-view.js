// Строит HTML детальной карточки проекта. Используется модалкой на главной странице.

function metaBlock(iconLabel, label, value) {
  if (value == null || value === "") return "";
  return (
    '<div class="meta-field">' +
      '<span class="meta-field__label">' + iconLabel + " " + escapeHtml(label) + "</span>" +
      '<span class="meta-field__value">' + escapeHtml(value) + "</span>" +
    "</div>"
  );
}

function renderCustomerBlock(entity) {
  if (!entity || !entity.name) return "";
  const logo = entity.logo
    ? '<img class="customer-block__logo" src="' + escapeHtml(entity.logo) + '" alt="">'
    : "";
  return (
    '<div class="customer-block">' + logo +
      '<span class="customer-block__name">' + escapeHtml(entity.name) + "</span>" +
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

  const progressHtml = renderProgressBar(project.progress);
  const progress = progressHtml ? '<div class="project-header__progress">' + progressHtml + "</div>" : "";

  const cover = project.coverImage
    ? '<img class="project-header__cover" src="' + escapeHtml(project.coverImage) + '" alt="">'
    : "";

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
      '<div class="project-header__side">' + cover + renderCustomerBlock(project.customer) + "</div>" +
    "</div>"
  );
}

function renderImagesSection(images) {
  if (!images || !images.length) return "";
  const items = images
    .map((src) =>
      '<button class="gallery__img-btn" type="button" data-src="' + escapeHtml(src) + '">' +
        '<img class="gallery__img" src="' + escapeHtml(src) + '" alt="">' +
      "</button>"
    )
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
        '<thead><tr><th class="data-table__status-col">Статус</th><th>Наименование задачи</th></tr></thead>' +
        "<tbody>" + rows + "</tbody>" +
      "</table></div>" +
    "</details>"
  );
}

function renderEmployeesSection(employees) {
  if (!employees || !employees.length) return "";
  const rows = employees
    .map((e) =>
      "<tr><td>" + escapeHtml(e.name) + "</td><td>" + escapeHtml(e.department || "") + "</td><td>" + escapeHtml(e.role || "") + "</td></tr>"
    )
    .join("");
  return (
    '<details class="section" open>' +
      "<summary>Сотрудники</summary>" +
      '<div class="section__body"><table class="data-table">' +
        "<thead><tr><th>Фамилия Имя</th><th>Отдел</th><th>Роль в проекте</th></tr></thead>" +
        "<tbody>" + rows + "</tbody>" +
      "</table></div>" +
    "</details>"
  );
}

function renderFeedbackSection(feedback) {
  if (!feedback || !feedback.text) return "";
  const author = feedback.author
    ? '<div class="feedback-block__author">' + escapeHtml(feedback.author) + "</div>"
    : "";
  return (
    '<details class="section" open>' +
      "<summary>Отзыв заказчика</summary>" +
      '<div class="section__body"><div class="feedback-block">' +
        "«" + escapeHtml(feedback.text) + "»" + author +
      "</div></div>" +
    "</details>"
  );
}

function buildProjectViewHTML(project) {
  return (
    '<div class="project-view">' +
      renderProjectHeader(project) +
      renderImagesSection(project.images) +
      renderTasksSection(project.tasks) +
      renderEmployeesSection(project.employees) +
      renderFeedbackSection(project.feedback) +
    "</div>"
  );
}
