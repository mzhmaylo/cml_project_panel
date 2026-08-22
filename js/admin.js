// Локальный редактор данных панели. Работает целиком в браузере:
// с File System Access API — читает/пишет файлы прямо в папке репозитория;
// без неё — позволяет загрузить текущие JSON и скачать обновлённые (картинки — вручную).

const hasFsApi = "showDirectoryPicker" in window;

let rootHandle = null;
let activeProjectIndex = -1;

const state = {
  config: { orgName: "", orgLogo: "" },
  load: { employees: [], compute: [] },
  projects: [],
};

function extOf(filename) {
  const m = /\.([a-zA-Z0-9]+)$/.exec(filename || "");
  return m ? m[1].toLowerCase() : "png";
}

function setStatus(text, isError) {
  const el = document.getElementById("save-status");
  el.textContent = text;
  el.classList.toggle("is-error", !!isError);
}

// ---- File System Access helpers ----

async function getDirHandle(root, path, create) {
  const parts = path.split("/").filter(Boolean);
  let dir = root;
  for (const part of parts) dir = await dir.getDirectoryHandle(part, { create: !!create });
  return dir;
}
async function getFileHandleForPath(root, path, create) {
  const parts = path.split("/").filter(Boolean);
  const fileName = parts.pop();
  const dir = await getDirHandle(root, parts.join("/"), create);
  return dir.getFileHandle(fileName, { create: !!create });
}
async function readJSONFile(root, path, fallback) {
  try {
    const fh = await getFileHandleForPath(root, path, false);
    const file = await fh.getFile();
    return JSON.parse(await file.text());
  } catch (e) {
    return fallback;
  }
}
async function writeJSONFile(root, path, data) {
  const fh = await getFileHandleForPath(root, path, true);
  const writable = await fh.createWritable();
  await writable.write(JSON.stringify(data, null, 2) + "\n");
  await writable.close();
}
async function writeBlobFile(root, path, blob) {
  const fh = await getFileHandleForPath(root, path, true);
  const writable = await fh.createWritable();
  await writable.write(blob);
  await writable.close();
}
async function readFileAsObjectURL(root, path) {
  try {
    const fh = await getFileHandleForPath(root, path, false);
    const file = await fh.getFile();
    return URL.createObjectURL(file);
  } catch (e) {
    return null;
  }
}

function downloadJSON(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2) + "\n"], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(a.href);
}

function readInputFileAsJSON(input) {
  return new Promise((resolve) => {
    const file = input.files && input.files[0];
    if (!file) return resolve(null);
    const reader = new FileReader();
    reader.onload = () => {
      try { resolve(JSON.parse(reader.result)); } catch (e) { resolve(null); }
    };
    reader.onerror = () => resolve(null);
    reader.readAsText(file);
  });
}

// ---- Load table (weekly points) ----

function renderLoadTable(tableId, key) {
  const tbody = document.querySelector("#" + tableId + " tbody");
  tbody.innerHTML = "";
  state.load[key].forEach((point, i) => {
    const tr = document.createElement("tr");

    const weekTd = document.createElement("td");
    weekTd.append("Нед. ");
    const weekInput = document.createElement("input");
    weekInput.type = "number";
    weekInput.value = point.week;
    weekInput.style.width = "60px";
    weekInput.addEventListener("input", () => { state.load[key][i].week = Number(weekInput.value); });
    weekTd.appendChild(weekInput);

    const valTd = document.createElement("td");
    const valInput = document.createElement("input");
    valInput.type = "number";
    valInput.min = "0";
    valInput.max = "100";
    valInput.value = point.value;
    valInput.style.width = "70px";
    valInput.addEventListener("input", () => { state.load[key][i].value = Number(valInput.value); });
    valTd.appendChild(valInput);
    valTd.append("%");

    const btnTd = document.createElement("td");
    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn btn--small btn--danger";
    delBtn.textContent = "✕";
    delBtn.addEventListener("click", () => { state.load[key].splice(i, 1); renderLoadTable(tableId, key); });
    btnTd.appendChild(delBtn);

    tr.append(weekTd, valTd, btnTd);
    tbody.appendChild(tr);
  });

  const addTr = document.createElement("tr");
  const addTd = document.createElement("td");
  addTd.colSpan = 3;
  const addBtn = document.createElement("button");
  addBtn.type = "button";
  addBtn.className = "btn btn--small";
  addBtn.textContent = "+ неделя";
  addBtn.addEventListener("click", () => {
    const last = state.load[key][state.load[key].length - 1];
    state.load[key].push({ week: last ? last.week + 1 : 1, value: last ? last.value : 0 });
    renderLoadTable(tableId, key);
  });
  addTd.appendChild(addBtn);
  addTr.appendChild(addTd);
  tbody.appendChild(addTr);
}

function renderLoadTables() {
  renderLoadTable("load-compute-table", "compute");
  renderLoadTable("load-employees-table", "employees");
}

// ---- Config form ----

function renderConfigForm() {
  document.getElementById("cfg-org-name").value = state.config.orgName || "";
  document.getElementById("cfg-org-name").oninput = (e) => { state.config.orgName = e.target.value; };
  document.getElementById("cfg-org-logo").onchange = (e) => {
    state.config._logoFile = e.target.files[0] || null;
  };
}

// ---- Project list ----

function nextFreeId() {
  const max = state.projects.reduce((m, p) => Math.max(m, Number(p.id) || 0), 0);
  return max + 1;
}

function renderProjectList() {
  const list = document.getElementById("project-list");
  list.innerHTML = "";
  state.projects.forEach((p, i) => {
    const row = document.createElement("div");
    row.className = "project-list-item" + (i === activeProjectIndex ? " is-active" : "");
    const idSpan = document.createElement("span");
    idSpan.className = "project-list-item__id";
    idSpan.textContent = "#" + (p.id ?? "?");
    const nameSpan = document.createElement("span");
    nameSpan.className = "project-list-item__name";
    nameSpan.textContent = p.name || "(без названия)";
    row.append(idSpan, nameSpan);
    row.addEventListener("click", () => selectProject(i));
    list.appendChild(row);
  });
}

async function selectProject(i) {
  activeProjectIndex = i;
  renderProjectList();
  await renderProjectForm();
}

// ---- Repeatable list helper (tasks / employees) ----

function renderRepeatable(container, items, fields, onChange) {
  container.innerHTML = "";
  items.forEach((item, i) => {
    const row = document.createElement("div");
    row.className = "repeatable-row";
    fields.forEach((f) => {
      let input;
      if (f.type === "checkbox") {
        input = document.createElement("input");
        input.type = "checkbox";
        input.checked = !!item[f.key];
        input.style.flex = "0";
        input.addEventListener("change", () => { item[f.key] = input.checked; });
      } else {
        input = document.createElement("input");
        input.type = "text";
        input.placeholder = f.label;
        input.value = item[f.key] || "";
        input.addEventListener("input", () => { item[f.key] = input.value; });
      }
      row.appendChild(input);
    });
    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn btn--small btn--danger";
    delBtn.textContent = "✕";
    delBtn.addEventListener("click", () => { items.splice(i, 1); onChange(); });
    row.appendChild(delBtn);
    container.appendChild(row);
  });
}

// ---- Project form ----

async function renderProjectForm() {
  const wrap = document.getElementById("project-form-wrap");
  const form = document.getElementById("project-form");
  if (activeProjectIndex < 0 || !state.projects[activeProjectIndex]) {
    wrap.hidden = true;
    return;
  }
  wrap.hidden = false;
  const project = state.projects[activeProjectIndex];
  project.customer = project.customer || {};
  project.statusLabel = project.statusLabel || { text: "", color: "red" };
  project.tasks = project.tasks || [];
  project.employees = project.employees || [];
  project.images = project.images || [];
  project.feedback = project.feedback || { text: "", author: "" };

  form.innerHTML = "";

  const basic = document.createElement("fieldset");
  basic.innerHTML = '<legend>Основное</legend>';
  form.appendChild(basic);

  function field(labelText, value, onInput, type) {
    const label = document.createElement("label");
    label.textContent = labelText;
    const input = document.createElement("input");
    input.type = type || "text";
    input.value = value == null ? "" : value;
    input.addEventListener("input", () => onInput(input.value));
    label.appendChild(input);
    return label;
  }

  const row1 = document.createElement("div");
  row1.className = "form-row";
  row1.appendChild(field("ID (порядок карточек)", project.id, (v) => { project.id = Number(v); renderProjectList(); }, "number"));
  row1.appendChild(field("Название проекта", project.name, (v) => { project.name = v; renderProjectList(); }));
  basic.appendChild(row1);

  const descLabel = document.createElement("label");
  descLabel.textContent = "Описание";
  const descArea = document.createElement("textarea");
  descArea.value = project.description || "";
  descArea.addEventListener("input", () => { project.description = descArea.value; });
  descLabel.appendChild(descArea);
  basic.appendChild(descLabel);

  const row2 = document.createElement("div");
  row2.className = "form-row";
  row2.appendChild(field("Заказчик", project.customer.name, (v) => { project.customer.name = v; }));
  row2.appendChild(field("Отдел-исполнитель", project.department, (v) => { project.department = v; }));
  basic.appendChild(row2);

  const row3 = document.createElement("div");
  row3.className = "form-row";
  row3.appendChild(field("Дата начала", project.dateStart, (v) => { project.dateStart = v; }, "date"));
  row3.appendChild(field("Дата окончания", project.dateEnd, (v) => { project.dateEnd = v; }, "date"));
  row3.appendChild(field("Стоимость, ₽", project.cost, (v) => { project.cost = v === "" ? null : Number(v); }, "number"));
  row3.appendChild(field("Прогресс, %", project.progress, (v) => { project.progress = Number(v); }, "number"));
  basic.appendChild(row3);

  const row4 = document.createElement("div");
  row4.className = "form-row";
  row4.appendChild(field("Статус-плашка (текст, пусто = скрыта)", project.statusLabel.text, (v) => { project.statusLabel.text = v; }));
  const colorLabel = document.createElement("label");
  colorLabel.textContent = "Цвет плашки";
  const colorSelect = document.createElement("select");
  ["red", "blue"].forEach((c) => {
    const opt = document.createElement("option");
    opt.value = c; opt.textContent = c === "red" ? "красный" : "синий";
    if (project.statusLabel.color === c) opt.selected = true;
    colorSelect.appendChild(opt);
  });
  colorSelect.addEventListener("change", () => { project.statusLabel.color = colorSelect.value; });
  colorLabel.appendChild(colorSelect);
  row4.appendChild(colorLabel);
  basic.appendChild(row4);

  // Images
  const imagesFs = document.createElement("fieldset");
  imagesFs.innerHTML = '<legend>Изображения</legend>';
  form.appendChild(imagesFs);

  const coverLabel = document.createElement("label");
  coverLabel.textContent = "Обложка (на карточке и вверху страницы проекта)";
  if (hasFsApi) {
    const coverInput = document.createElement("input");
    coverInput.type = "file";
    coverInput.accept = "image/*";
    coverInput.addEventListener("change", () => { project._coverFile = coverInput.files[0] || null; });
    coverLabel.appendChild(coverInput);
  } else {
    coverLabel.appendChild(field("", project.coverImage, (v) => { project.coverImage = v; }).firstChild);
  }
  imagesFs.appendChild(coverLabel);

  const logoLabel = document.createElement("label");
  logoLabel.textContent = "Логотип заказчика";
  if (hasFsApi) {
    const logoInput = document.createElement("input");
    logoInput.type = "file";
    logoInput.accept = "image/*";
    logoInput.addEventListener("change", () => { project._customerLogoFile = logoInput.files[0] || null; });
    logoLabel.appendChild(logoInput);
  } else {
    logoLabel.appendChild(field("", project.customer.logo, (v) => { project.customer.logo = v; }).firstChild);
  }
  imagesFs.appendChild(logoLabel);

  const galleryLabel = document.createElement("label");
  galleryLabel.textContent = "Галерея (несколько картинок)";
  imagesFs.appendChild(galleryLabel);

  const thumbRow = document.createElement("div");
  thumbRow.className = "image-thumb-row";
  imagesFs.appendChild(thumbRow);

  async function renderThumbs() {
    thumbRow.innerHTML = "";
    for (const path of project.images) {
      const thumb = document.createElement("div");
      thumb.className = "image-thumb";
      const img = document.createElement("img");
      if (hasFsApi) img.src = (await readFileAsObjectURL(rootHandle, path)) || "";
      else img.src = path;
      const rm = document.createElement("button");
      rm.className = "image-thumb__remove";
      rm.type = "button";
      rm.textContent = "✕";
      rm.addEventListener("click", () => {
        project.images = project.images.filter((p) => p !== path);
        renderThumbs();
      });
      thumb.append(img, rm);
      thumbRow.appendChild(thumb);
    }
    (project._newImageFiles || []).forEach((file, i) => {
      const thumb = document.createElement("div");
      thumb.className = "image-thumb";
      const img = document.createElement("img");
      img.src = URL.createObjectURL(file);
      const rm = document.createElement("button");
      rm.className = "image-thumb__remove";
      rm.type = "button";
      rm.textContent = "✕";
      rm.addEventListener("click", () => { project._newImageFiles.splice(i, 1); renderThumbs(); });
      thumb.append(img, rm);
      thumbRow.appendChild(thumb);
    });
  }
  await renderThumbs();

  if (hasFsApi) {
    const addImgInput = document.createElement("input");
    addImgInput.type = "file";
    addImgInput.accept = "image/*";
    addImgInput.multiple = true;
    addImgInput.addEventListener("change", () => {
      project._newImageFiles = (project._newImageFiles || []).concat(Array.from(addImgInput.files));
      addImgInput.value = "";
      renderThumbs();
    });
    imagesFs.appendChild(addImgInput);
  } else {
    const addPathRow = document.createElement("div");
    addPathRow.className = "repeatable-row";
    const pathInput = document.createElement("input");
    pathInput.type = "text";
    pathInput.placeholder = "data/projects/.../imgN.jpg";
    const addBtn = document.createElement("button");
    addBtn.type = "button";
    addBtn.className = "btn btn--small";
    addBtn.textContent = "+ путь";
    addBtn.addEventListener("click", () => {
      if (pathInput.value) { project.images.push(pathInput.value); pathInput.value = ""; renderThumbs(); }
    });
    addPathRow.append(pathInput, addBtn);
    imagesFs.appendChild(addPathRow);
  }

  // Tasks
  const tasksFs = document.createElement("fieldset");
  tasksFs.innerHTML = '<legend>Задачи</legend>';
  const tasksContainer = document.createElement("div");
  tasksFs.appendChild(tasksContainer);
  const addTaskBtn = document.createElement("button");
  addTaskBtn.type = "button";
  addTaskBtn.className = "btn btn--small";
  addTaskBtn.textContent = "+ задача";
  function refreshTasks() {
    renderRepeatable(tasksContainer, project.tasks, [{ key: "name", label: "Название задачи" }, { key: "done", type: "checkbox" }], refreshTasks);
  }
  addTaskBtn.addEventListener("click", () => { project.tasks.push({ name: "", done: false }); refreshTasks(); });
  refreshTasks();
  tasksFs.appendChild(addTaskBtn);
  form.appendChild(tasksFs);

  // Employees
  const empFs = document.createElement("fieldset");
  empFs.innerHTML = '<legend>Сотрудники</legend>';
  const empContainer = document.createElement("div");
  empFs.appendChild(empContainer);
  function refreshEmployees() {
    renderRepeatable(empContainer, project.employees, [
      { key: "name", label: "Фамилия Имя" },
      { key: "department", label: "Отдел" },
      { key: "role", label: "Роль в проекте" },
    ], refreshEmployees);
  }
  const addEmpBtn = document.createElement("button");
  addEmpBtn.type = "button";
  addEmpBtn.className = "btn btn--small";
  addEmpBtn.textContent = "+ сотрудник";
  addEmpBtn.addEventListener("click", () => { project.employees.push({ name: "", department: "", role: "" }); refreshEmployees(); });
  refreshEmployees();
  empFs.appendChild(addEmpBtn);
  form.appendChild(empFs);

  // Feedback
  const fbFs = document.createElement("fieldset");
  fbFs.innerHTML = '<legend>Отзыв заказчика (необязательно)</legend>';
  const fbText = document.createElement("label");
  fbText.textContent = "Текст отзыва";
  const fbTextarea = document.createElement("textarea");
  fbTextarea.value = project.feedback.text || "";
  fbTextarea.addEventListener("input", () => { project.feedback.text = fbTextarea.value; });
  fbText.appendChild(fbTextarea);
  fbFs.appendChild(fbText);
  fbFs.appendChild(field("Автор отзыва", project.feedback.author, (v) => { project.feedback.author = v; }));
  form.appendChild(fbFs);

  // Delete project
  const deleteBtn = document.createElement("button");
  deleteBtn.type = "button";
  deleteBtn.className = "btn btn--danger";
  deleteBtn.textContent = "Удалить проект";
  deleteBtn.addEventListener("click", () => {
    if (!confirm("Удалить проект «" + (project.name || "без названия") + "»?")) return;
    state.projects.splice(activeProjectIndex, 1);
    activeProjectIndex = -1;
    renderProjectList();
    renderProjectForm();
  });
  form.appendChild(deleteBtn);
}

// ---- Save ----

function cleanProjectForOutput(project) {
  const clean = JSON.parse(JSON.stringify(project, (k, v) => (k.startsWith("_") ? undefined : v)));
  if (clean.cost === null || clean.cost === "" || isNaN(clean.cost)) delete clean.cost;
  if (!clean.statusLabel || !clean.statusLabel.text) delete clean.statusLabel;
  if (!clean.feedback || !clean.feedback.text) delete clean.feedback;
  if (clean.customer && !clean.customer.logo) delete clean.customer.logo;
  return clean;
}

async function saveWithFsApi() {
  setStatus("Сохранение…");
  try {
    let orgLogoPath = state.config.orgLogo || "";
    if (state.config._logoFile) {
      orgLogoPath = "assets/logo-org." + extOf(state.config._logoFile.name);
      await writeBlobFile(rootHandle, orgLogoPath, state.config._logoFile);
    }
    await writeJSONFile(rootHandle, "data/config.json", { orgName: state.config.orgName, orgLogo: orgLogoPath });
    await writeJSONFile(rootHandle, "data/load.json", { employees: state.load.employees, compute: state.load.compute });

    const output = [];
    for (const project of state.projects) {
      const clean = cleanProjectForOutput(project);

      if (project._coverFile) {
        const path = `data/projects/${project.id}/cover.${extOf(project._coverFile.name)}`;
        await writeBlobFile(rootHandle, path, project._coverFile);
        clean.coverImage = path;
      }
      if (project._customerLogoFile) {
        const path = `data/projects/${project.id}/customer-logo.${extOf(project._customerLogoFile.name)}`;
        await writeBlobFile(rootHandle, path, project._customerLogoFile);
        clean.customer = clean.customer || {};
        clean.customer.logo = path;
      }
      if (project._newImageFiles && project._newImageFiles.length) {
        for (const file of project._newImageFiles) {
          const path = `data/projects/${project.id}/img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${extOf(file.name)}`;
          await writeBlobFile(rootHandle, path, file);
          clean.images = [...(clean.images || []), path];
        }
      }
      output.push(clean);
    }
    await writeJSONFile(rootHandle, "data/projects.json", output);

    state.config._logoFile = null;
    state.projects = output;
    activeProjectIndex = -1;
    renderProjectList();
    await renderProjectForm();

    setStatus("Сохранено ✓ — теперь закоммитьте и запушьте изменения через git.");
  } catch (e) {
    console.error(e);
    setStatus("Ошибка сохранения: " + e.message, true);
  }
}

function saveAsDownloads() {
  downloadJSON("config.json", { orgName: state.config.orgName, orgLogo: state.config.orgLogo });
  downloadJSON("load.json", { employees: state.load.employees, compute: state.load.compute });
  downloadJSON("projects.json", state.projects.map(cleanProjectForOutput));
  setStatus("Файлы скачаны — замените ими data/config.json, data/load.json, data/projects.json вручную.");
}

// ---- Init ----

async function loadAllFromFolder() {
  state.config = (await readJSONFile(rootHandle, "data/config.json", null)) || { orgName: "", orgLogo: "" };
  state.load = (await readJSONFile(rootHandle, "data/load.json", null)) || { employees: [], compute: [] };
  state.load.employees = state.load.employees || [];
  state.load.compute = state.load.compute || [];
  state.projects = (await readJSONFile(rootHandle, "data/projects.json", null)) || [];

  renderConfigForm();
  renderLoadTables();
  renderProjectList();
  activeProjectIndex = -1;
  await renderProjectForm();
}

function initNoApiMode() {
  document.getElementById("admin-support-warning").hidden = false;
  document.getElementById("pick-folder-btn").textContent = "Загрузить текущие data/*.json (необязательно)";
  document.getElementById("pick-folder-btn").addEventListener("click", async () => {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    input.accept = ".json";
    input.addEventListener("change", async () => {
      for (const file of Array.from(input.files)) {
        const text = await file.text();
        try {
          const data = JSON.parse(text);
          if (file.name.includes("config")) state.config = data;
          else if (file.name.includes("load")) state.load = data;
          else if (file.name.includes("projects")) state.projects = data;
        } catch (e) { /* ignore unreadable file */ }
      }
      state.load.employees = state.load.employees || [];
      state.load.compute = state.load.compute || [];
      renderConfigForm();
      renderLoadTables();
      renderProjectList();
      document.getElementById("admin-editor").hidden = false;
      document.getElementById("admin-folder-name").textContent = "Файлы загружены (без сохранения на диск)";
    });
    input.click();
  });
  document.getElementById("save-btn").textContent = "Скачать JSON";
  document.getElementById("save-btn").addEventListener("click", saveAsDownloads);
  document.getElementById("admin-editor").hidden = false;
}

function initFsApiMode() {
  document.getElementById("pick-folder-btn").addEventListener("click", async () => {
    try {
      rootHandle = await window.showDirectoryPicker();
    } catch (e) {
      return;
    }
    document.getElementById("admin-folder-name").textContent = "Папка: " + rootHandle.name;
    await loadAllFromFolder();
    document.getElementById("admin-editor").hidden = false;
  });
  document.getElementById("save-btn").addEventListener("click", saveWithFsApi);
}

document.getElementById("add-project-btn").addEventListener("click", () => {
  state.projects.push({
    id: nextFreeId(), name: "", customer: {}, department: "",
    dateStart: "", dateEnd: "", cost: null, progress: 0,
    coverImage: "", description: "", images: [], tasks: [], employees: [],
  });
  selectProject(state.projects.length - 1);
});

if (hasFsApi) initFsApiMode();
else initNoApiMode();
