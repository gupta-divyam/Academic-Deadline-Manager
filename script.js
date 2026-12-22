const form = document.querySelector("form");
const title = document.querySelector("#title");
const due = document.querySelector("#due");
const submit = document.querySelector("#submit");
const cancel = document.querySelector("#cancel");
const filters = document.querySelectorAll("#filters button");
const list = document.querySelector("ul");
const template = document.querySelector("template");
const empty = document.querySelector("#empty");
const warning = document.querySelector("#warning");
const key = "deadlineTracker.tasks";
const format = { month: "short", day: "numeric", year: "numeric" };

let tasks = load();
let editing = null;
let filter = 0;
let today;

function check(task) {
  if (!task || typeof task.name !== "string" || !task.name.trim()) return false;
  if (typeof task.done !== "boolean" || typeof task.date !== "string") return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(task.date) || task.date.startsWith("0000")) return false;
  const date = new Date(task.date);
  return !isNaN(date.getTime()) && date.toISOString().slice(0, 10) === task.date;
}

function byDate(a, b) {
  return a.date.localeCompare(b.date);
}

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "[]");
    if (!Array.isArray(saved)) throw new Error("Invalid assignment list");

    const valid = [];
    for (const task of saved) {
      if (check(task)) valid.push(task);
    }
    if (valid.length !== saved.length) {
      warning.textContent = "Skipped invalid saved assignments.";
      warning.hidden = false;
    }
    return valid.sort(byDate);
  } catch {
    warning.textContent = "Could not load saved assignments.";
    warning.hidden = false;
    return [];
  }
}

function save() {
  tasks.sort(byDate);
  try {
    localStorage.setItem(key, JSON.stringify(tasks));
    warning.hidden = true;
  } catch {
    warning.textContent = "Changes are only available in this tab until you reload.";
    warning.hidden = false;
  }
  show();
}

function reset() {
  form.reset();
  editing = null;
  submit.textContent = "Add assignment";
  cancel.hidden = true;
}

function add(event) {
  event.preventDefault();
  const name = title.value.trim();
  if (!name) {
    title.value = "";
    title.reportValidity();
    return;
  }

  if (editing) {
    editing.name = name;
    editing.date = due.value;
  } else {
    tasks.push({ name, date: due.value, done: false });
    if (filter === 2) filter = 0;
  }
  reset();
  save();
}

function edit(task) {
  editing = task;
  title.value = task.name;
  due.value = task.date;
  submit.textContent = "Save changes";
  cancel.hidden = false;
  title.focus();
}

function remove(task) {
  if (!confirm("Delete " + task.name + "?")) return;
  if (editing === task) reset();
  tasks.splice(tasks.indexOf(task), 1);
  save();
}

function row(task) {
  const item = template.content.firstElementChild.cloneNode(true);
  const box = item.querySelector("input");
  const date = new Date(task.date + "T00:00:00");
  const late = !task.done && date < today;
  if (task.done) item.className = "done";
  if (late) item.className = "late";
  item.querySelector("strong").textContent = task.name;
  item.querySelector("p").textContent =
    (late ? "Overdue · " : "") + "Due " + date.toLocaleDateString("en-US", format);

  box.checked = task.done;
  box.setAttribute("aria-label", "Completed: " + task.name);
  box.onchange = function () {
    const index = Array.from(list.children).indexOf(item);
    task.done = box.checked;
    save();
    const next = list.children[index] || list.lastElementChild;
    if (next) next.querySelector("input").focus();
    else filters[filter].focus();
  };
  item.querySelector("button").onclick = () => edit(task);
  item.querySelector(".delete").onclick = () => remove(task);
  list.append(item);
}

function show() {
  today = new Date();
  today.setHours(0, 0, 0, 0);
  document.querySelector("#today").textContent =
    today.toLocaleDateString("en-US", { weekday: "long", ...format });

  list.replaceChildren();
  const counts = [tasks.length, 0, 0];
  for (const task of tasks) {
    const status = task.done ? 2 : 1;
    counts[status]++;
    if (filter === 0 || filter === status) row(task);
  }

  for (let i = 0; i < filters.length; i++) {
    filters[i].setAttribute("aria-pressed", i === filter);
    filters[i].querySelector("span").textContent = counts[i];
  }
  empty.hidden = counts[filter] > 0;
  empty.textContent = ["Add your first assignment above.", "No pending assignments.",
    "No completed assignments yet."][filter];
}

for (let i = 0; i < filters.length; i++) {
  filters[i].onclick = function () {
    filter = i;
    show();
  };
}

window.addEventListener("storage", function (event) {
  if (event.storageArea !== localStorage) return;
  if (event.key !== key && event.key !== null) return;

  warning.hidden = true;
  tasks = load();
  if (editing) {
    reset();
    warning.textContent = "Assignments changed in another tab. Please restart your edit.";
    warning.hidden = false;
  }
  show();
});

form.onsubmit = add;
cancel.onclick = reset;
show();
setInterval(function () {
  if (new Date().toDateString() !== today.toDateString()) show();
}, 30000);
