import { initializeApp } from "https://www.gstatic.com/firebasejs/12.14.0/firebase-app.js";
import {
  getDatabase,
  ref,
  push,
  set,
  update,
  remove,
  onValue,
} from "https://www.gstatic.com/firebasejs/12.14.0/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyAv1MXgszI27xlMwxltHseMfwq254bRp-o",
  authDomain: "rjsgh-todo-backend.firebaseapp.com",
  projectId: "rjsgh-todo-backend",
  storageBucket: "rjsgh-todo-backend.firebasestorage.app",
  messagingSenderId: "293293238171",
  appId: "1:293293238171:web:3599e3a313a42b4c70233e",
  databaseURL: "https://rjsgh-todo-backend-default-rtdb.firebaseio.com",
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);
const todosRef = ref(db, "todos");

const addForm = document.getElementById("addForm");
const addBtn = document.getElementById("addBtn");
const todoInput = document.getElementById("todoInput");
const statusMessage = document.getElementById("statusMessage");
const todoList = document.getElementById("todoList");
const emptyMessage = document.getElementById("emptyMessage");
const totalCount = document.getElementById("totalCount");
const doneCount = document.getElementById("doneCount");
const editModal = document.getElementById("editModal");
const editForm = document.getElementById("editForm");
const editInput = document.getElementById("editInput");
const saveEditBtn = document.getElementById("saveEditBtn");
const cancelEdit = document.getElementById("cancelEdit");
const modalDialog = document.querySelector(".modal");

let todos = [];
let editingId = null;
let isDragging = false;

function showError(message) {
  statusMessage.textContent = message;
  statusMessage.className = "status-message error";
  statusMessage.hidden = false;
}

function clearError() {
  statusMessage.hidden = true;
  statusMessage.textContent = "";
}

function resetAddButton() {
  addBtn.disabled = false;
  addBtn.textContent = "추가";
}

function resetSaveButton() {
  saveEditBtn.disabled = false;
  saveEditBtn.textContent = "저장";
}

function formatDateShort(timestamp) {
  if (!timestamp) return "-";
  const d = new Date(timestamp);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const h = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${y}.${m}.${day} ${h}:${min}`;
}

function getNextOrder() {
  if (todos.length === 0) return 0;
  return Math.max(...todos.map((item) => item.order ?? 0)) + 1;
}

function sortTodos(list) {
  return [...list].sort((a, b) => {
    const orderA = a.order ?? a.createdAt ?? 0;
    const orderB = b.order ?? b.createdAt ?? 0;
    return orderA - orderB;
  });
}

async function addTodo(text) {
  const trimmed = text.trim();
  if (!trimmed) return false;

  clearError();
  addBtn.disabled = true;
  addBtn.textContent = "추가 중...";

  const now = Date.now();

  try {
    const newTodoRef = push(todosRef);
    await set(newTodoRef, {
      text: trimmed,
      done: false,
      createdAt: now,
      updatedAt: null,
      order: getNextOrder(),
    });
    return true;
  } catch (error) {
    console.error("할일 추가 실패:", error);
    showError("할일 추가에 실패했습니다. Firebase 설정을 확인해 주세요.");
    return false;
  } finally {
    resetAddButton();
  }
}

async function updateTodo(id, text) {
  const trimmed = text.trim();
  if (!trimmed) return false;

  await update(ref(db, `todos/${id}`), {
    text: trimmed,
    updatedAt: Date.now(),
  });
  return true;
}

async function deleteTodo(id) {
  await remove(ref(db, `todos/${id}`));
}

async function toggleTodo(id, done) {
  await update(ref(db, `todos/${id}`), {
    done: !done,
    updatedAt: Date.now(),
  });
}

async function persistOrderFromDOM() {
  const items = [...todoList.querySelectorAll(".todo-item")];
  const updates = {};

  items.forEach((item, index) => {
    updates[`todos/${item.dataset.id}/order`] = index;
  });

  await update(ref(db), updates);
}

function getDragAfterElement(container, y) {
  const elements = [...container.querySelectorAll(".todo-item:not(.dragging)")];

  return elements.reduce(
    (closest, child) => {
      const box = child.getBoundingClientRect();
      const offset = y - box.top - box.height / 2;

      if (offset < 0 && offset > closest.offset) {
        return { offset, element: child };
      }
      return closest;
    },
    { offset: Number.NEGATIVE_INFINITY, element: null }
  ).element;
}

function setupDragAndDrop(li) {
  const handle = li.querySelector(".drag-handle");

  handle.addEventListener("dragstart", (e) => {
    isDragging = true;
    li.classList.add("dragging");
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", li.dataset.id);
  });

  handle.addEventListener("dragend", async () => {
    li.classList.remove("dragging");
    document.querySelectorAll(".todo-item").forEach((item) => {
      item.classList.remove("drag-over");
    });

    try {
      await persistOrderFromDOM();
    } catch (error) {
      console.error("순서 변경 실패:", error);
      showError("순서 변경에 실패했습니다.");
      render();
    } finally {
      isDragging = false;
      resetAddButton();
    }
  });
}

function setupListDragEvents() {
  todoList.addEventListener("dragover", (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";

    const dragging = todoList.querySelector(".dragging");
    if (!dragging) return;

    const afterElement = getDragAfterElement(todoList, e.clientY);

    document.querySelectorAll(".todo-item").forEach((item) => {
      item.classList.remove("drag-over");
    });

    if (afterElement) {
      afterElement.classList.add("drag-over");
      todoList.insertBefore(dragging, afterElement);
    } else {
      todoList.appendChild(dragging);
    }
  });

  todoList.addEventListener("drop", (e) => {
    e.preventDefault();
  });
}

function openEditModal(id) {
  const todo = todos.find((item) => item.id === id);
  if (!todo) return;

  editingId = id;
  editInput.value = todo.text;
  editModal.classList.add("is-open");
  editModal.setAttribute("aria-hidden", "false");
  editInput.focus();
  editInput.select();
}

function closeEditModal() {
  editingId = null;
  editModal.classList.remove("is-open");
  editModal.setAttribute("aria-hidden", "true");
  editInput.value = "";
  resetSaveButton();
}

function render() {
  todoList.innerHTML = "";
  const sorted = sortTodos(todos);

  sorted.forEach((todo) => {
    const li = document.createElement("li");
    li.className = `todo-item${todo.done ? " done" : ""}`;
    li.dataset.id = todo.id;

    const updatedLabel = todo.updatedAt
      ? formatDateShort(todo.updatedAt)
      : "없음";

    li.innerHTML = `
      <button type="button" class="drag-handle" aria-label="드래그하여 순서 변경" draggable="true">⠿</button>
      <label class="todo-checkbox-wrap" aria-label="완료 표시">
        <input type="checkbox" class="todo-checkbox" ${todo.done ? "checked" : ""}>
        <span class="checkbox-custom"></span>
      </label>
      <div class="todo-content">
        <div class="todo-left">
          <span class="todo-text">${escapeHtml(todo.text)}</span>
          ${todo.done ? '<span class="done-badge">완료</span>' : ""}
        </div>
        <div class="todo-dates">
          <span class="date-item"><em>등록</em>${formatDateShort(todo.createdAt)}</span>
          <span class="date-item"><em>수정</em>${updatedLabel}</span>
        </div>
      </div>
      <div class="todo-actions">
        <button type="button" class="btn btn-icon edit-btn" aria-label="수정">✏️</button>
        <button type="button" class="btn btn-icon danger delete-btn" aria-label="삭제">🗑️</button>
      </div>
    `;

    const checkbox = li.querySelector(".todo-checkbox");
    const editBtn = li.querySelector(".edit-btn");
    const deleteBtn = li.querySelector(".delete-btn");

    checkbox.addEventListener("change", async () => {
      try {
        await toggleTodo(todo.id, todo.done);
      } catch (error) {
        console.error("완료 상태 변경 실패:", error);
        showError("상태 변경에 실패했습니다.");
        render();
      } finally {
        resetAddButton();
      }
    });

    editBtn.addEventListener("click", () => openEditModal(todo.id));

    deleteBtn.addEventListener("click", async () => {
      if (!confirm("이 할일을 삭제할까요?")) return;

      try {
        await deleteTodo(todo.id);
      } catch (error) {
        console.error("할일 삭제 실패:", error);
        showError("할일 삭제에 실패했습니다.");
      } finally {
        resetAddButton();
      }
    });

    setupDragAndDrop(li);
    todoList.appendChild(li);
  });

  const total = todos.length;
  const done = todos.filter((item) => item.done).length;

  totalCount.textContent = `전체 ${total}개`;
  doneCount.textContent = `완료 ${done}개`;
  emptyMessage.hidden = total > 0;
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

setupListDragEvents();

onValue(
  todosRef,
  (snapshot) => {
    clearError();
    const data = snapshot.val();

    if (!data) {
      todos = [];
    } else {
      todos = Object.entries(data).map(([id, item]) => ({
        id,
        text: item.text ?? "",
        done: item.done ?? false,
        createdAt: item.createdAt ?? 0,
        updatedAt: item.updatedAt ?? null,
        order: item.order ?? null,
      }));
    }

    resetAddButton();

    if (!isDragging) {
      render();
    }
  },
  (error) => {
    console.error("할일 목록 불러오기 실패:", error);
    showError("할일 목록을 불러오지 못했습니다. Firebase 연결을 확인해 주세요.");
    resetAddButton();
  }
);

addForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const added = await addTodo(todoInput.value);
  if (added) {
    todoInput.value = "";
  }
  todoInput.focus();
});

editForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const id = editingId;
  const text = editInput.value;
  if (!id) return;

  saveEditBtn.disabled = true;
  saveEditBtn.textContent = "저장 중...";

  try {
    await updateTodo(id, text);
    closeEditModal();
  } catch (error) {
    console.error("할일 수정 실패:", error);
    showError("할일 수정에 실패했습니다.");
  } finally {
    resetSaveButton();
    resetAddButton();
  }
});

cancelEdit.addEventListener("click", closeEditModal);

editModal.addEventListener("click", (e) => {
  if (e.target === editModal) {
    closeEditModal();
  }
});

modalDialog.addEventListener("click", (e) => {
  e.stopPropagation();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && editModal.classList.contains("is-open")) {
    closeEditModal();
  }
});
