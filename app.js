'use strict';

const taskKey = 'daily-organizer.tasks';
const themeKey = 'daily-organizer.theme';
const storageWarning = document.querySelector('#storage-warning');

function readStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch (error) {
    storageWarning.hidden = false;
    return null;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    storageWarning.hidden = false;
  }
}

function loadTasks() {
  try {
    const raw = readStorage(taskKey);
    if (raw === null) return [];
    const saved = JSON.parse(raw);
    if (Array.isArray(saved) && saved.every(task =>
      task && typeof task.text === 'string' && typeof task.completed === 'boolean'
    )) {
      return saved;
    }
  } catch (error) {
    // Treat malformed data like an unsupported saved format.
  }
  storageWarning.hidden = false;
  return [];
}

const themeButton = document.querySelector('#theme');
const savedTheme = readStorage(themeKey);
const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
let dark = savedTheme === 'dark' || (savedTheme !== 'light' && prefersDark);

function displayTheme() {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  themeButton.setAttribute('aria-pressed', String(dark));
}

displayTheme();
themeButton.addEventListener('click', () => {
  dark = !dark;
  displayTheme();
  writeStorage(themeKey, dark ? 'dark' : 'light');
});

const dateElement = document.querySelector('#date');
const clockElement = document.querySelector('#clock');
const dateFormat = new Intl.DateTimeFormat('zh-TW', { dateStyle: 'full' });
const clockFormat = new Intl.DateTimeFormat('zh-TW', {
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
});

function updateClock() {
  const now = new Date();
  dateElement.textContent = dateFormat.format(now);
  const month = ('0' + (now.getMonth() + 1)).slice(-2);
  const day = ('0' + now.getDate()).slice(-2);
  dateElement.dateTime = `${now.getFullYear()}-${month}-${day}`;
  clockElement.textContent = clockFormat.format(now);
  clockElement.dateTime = clockElement.textContent;
}

updateClock();
window.setInterval(updateClock, 1000);

const tasks = loadTasks();
const addForm = document.querySelector('#add-form');
const newTask = document.querySelector('#new-task');
const list = document.querySelector('#task-list');
const template = document.querySelector('#task-template');
const status = document.querySelector('#status');
const totalElement = document.querySelector('#total');
const completedElement = document.querySelector('#completed');
const rateElement = document.querySelector('#rate');
const progress = document.querySelector('#progress');
const empty = document.querySelector('#empty');

function updateStats() {
  const total = tasks.length;
  const completed = tasks.filter(task => task.completed).length;
  const rate = total ? Math.round(completed * 100 / total) : 0;
  totalElement.textContent = total;
  completedElement.textContent = completed;
  rateElement.textContent = `${rate}%`;
  progress.value = rate;
  progress.textContent = `${rate}%`;
  empty.hidden = total > 0;
}

function saveTasks(message) {
  writeStorage(taskKey, JSON.stringify(tasks));
  updateStats();
  status.textContent = message;
}

function taskText(input) {
  const value = input.value.trim();
  if (!value) {
    input.setCustomValidity('請輸入待辦事項內容。');
    input.reportValidity();
  }
  return value;
}

function clearValidation(input) {
  input.addEventListener('input', () => input.setCustomValidity(''));
}

function appendTask(task) {
  const row = template.content.firstElementChild.cloneNode(true);
  const view = row.querySelector('.task-view');
  const checkbox = row.querySelector('input[type="checkbox"]');
  const text = row.querySelector('.task-text');
  const editButton = row.querySelector('.edit');
  const deleteButton = row.querySelector('.delete');
  const editForm = row.querySelector('.edit-form');
  const editInput = editForm.querySelector('input');

  function displayText() {
    text.textContent = task.text;
    editButton.setAttribute('aria-label', `編輯：${task.text}`);
    deleteButton.setAttribute('aria-label', `刪除：${task.text}`);
  }

  function closeEditor() {
    editForm.hidden = true;
    view.hidden = false;
    editButton.focus();
  }

  displayText();
  checkbox.checked = task.completed;
  checkbox.addEventListener('change', () => {
    task.completed = checkbox.checked;
    saveTasks(task.completed ? '已完成待辦事項。' : '已取消完成待辦事項。');
  });

  editButton.addEventListener('click', () => {
    editInput.value = task.text;
    editInput.setCustomValidity('');
    view.hidden = true;
    editForm.hidden = false;
    editInput.select();
    editInput.focus();
  });

  clearValidation(editInput);
  editForm.addEventListener('submit', event => {
    event.preventDefault();
    const value = taskText(editInput);
    if (!value) return;
    task.text = value;
    displayText();
    closeEditor();
    saveTasks('已更新待辦事項。');
  });
  editForm.querySelector('.cancel').addEventListener('click', closeEditor);
  editForm.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.isComposing) closeEditor();
  });

  deleteButton.addEventListener('click', () => {
    const adjacentRow = row.nextElementSibling || row.previousElementSibling;
    tasks.splice(tasks.indexOf(task), 1);
    row.remove();
    saveTasks('已刪除待辦事項。');
    const nextFocus = adjacentRow && adjacentRow.querySelector('.task-view:not([hidden]) .delete, .edit-form:not([hidden]) input');
    (nextFocus || newTask).focus();
  });

  list.appendChild(row);
}

clearValidation(newTask);
addForm.addEventListener('submit', event => {
  event.preventDefault();
  const value = taskText(newTask);
  if (!value) return;
  const task = { text: value, completed: false };
  tasks.push(task);
  appendTask(task);
  addForm.reset();
  newTask.focus();
  saveTasks('已新增待辦事項。');
});

tasks.forEach(appendTask);
updateStats();
