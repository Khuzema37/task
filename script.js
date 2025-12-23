// --- State Management ---
let tasks = JSON.parse(localStorage.getItem("proTaskerData")) || [];
let pendingPage = 1;
let completedPage = 1;
const ITEMS_PER_PAGE = 5;

// --- Initialization ---
document.addEventListener("DOMContentLoaded", () => {
    renderAll();
    loadTheme();
});

// --- Image Generation Function ---
function downloadAsImage(elementId, fileName) {
    const element = document.getElementById(elementId);

    // Determine background color based on current theme to ensure image isn't transparent
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    const bgColor = isDark ? "#1f2937" : "#ffffff";

    // html2canvas config
    html2canvas(element, {
        backgroundColor: bgColor,
        scale: 2, // High resolution
    }).then((canvas) => {
        const link = document.createElement("a");
        link.download = fileName;
        link.href = canvas.toDataURL("image/png");
        link.click();
    });
}

// --- Core Functions ---

function addTask() {
    const input = document.getElementById("taskInput");
    const taskText = input.value.trim();

    if (!taskText) {
        alert("Please enter a task description.");
        return;
    }

    const newTask = {
        id: Date.now(),
        text: taskText,
        status: "pending",
        dateAdded: new Date().toLocaleDateString(),
        dateCompleted: "-",
    };

    tasks.unshift(newTask);
    saveAndRender();
    input.value = "";
}

function markCompleted(id) {
    const task = tasks.find((t) => t.id === id);
    if (task) {
        task.status = "completed";
        task.dateCompleted =
            new Date().toLocaleDateString() +
            " " +
            new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        saveAndRender();
    }
}

function deleteTask(id) {
    if (confirm("Are you sure you want to permanently delete this task?")) {
        tasks = tasks.filter((t) => t.id !== id);
        saveAndRender();
    }
}

// --- JSON File Handling ---

function exportData() {
    if (tasks.length === 0) {
        alert("No tasks to export!");
        return;
    }
    const dataStr = JSON.stringify(tasks, null, 2);
    const blob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tasks_backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

function importData(inputElement) {
    const file = inputElement.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function (e) {
        try {
            const importedTasks = JSON.parse(e.target.result);
            if (Array.isArray(importedTasks)) {
                if (confirm(`Found ${importedTasks.length} tasks in file. Overwrite current list?`)) {
                    tasks = importedTasks;
                    saveAndRender();
                    alert("Import successful!");
                }
            } else {
                alert("Invalid JSON format.");
            }
        } catch (error) {
            alert("Error reading file: " + error.message);
        }
        inputElement.value = "";
    };
    reader.readAsText(file);
}

// --- Edit Modal Functions ---

function openEditModal(id) {
    const task = tasks.find((t) => t.id === id);
    if (task) {
        document.getElementById("editTaskId").value = id;
        document.getElementById("editTaskInput").value = task.text;
        document.getElementById("editModal").classList.add("active");
        document.getElementById("editTaskInput").focus();
    }
}

function closeModal() {
    document.getElementById("editModal").classList.remove("active");
}

function saveEdit() {
    const id = parseInt(document.getElementById("editTaskId").value);
    const newText = document.getElementById("editTaskInput").value.trim();

    if (newText) {
        const task = tasks.find((t) => t.id === id);
        if (task) {
            task.text = newText;
            saveAndRender();
            closeModal();
        }
    } else {
        alert("Task description cannot be empty");
    }
}

window.onclick = function (event) {
    const modal = document.getElementById("editModal");
    if (event.target == modal) closeModal();
};

// --- Rendering Logic ---

function renderAll() {
    renderTable("pending");
    renderTable("completed");
}

function renderTable(type) {
    const tableBody = document.getElementById(`${type}TableBody`);
    const paginationDiv = document.getElementById(`${type}Pagination`);

    const filteredTasks = tasks.filter((t) => t.status === type);
    const currentPage = type === "pending" ? pendingPage : completedPage;
    const totalPages = Math.ceil(filteredTasks.length / ITEMS_PER_PAGE) || 1;

    const safePage = Math.min(Math.max(currentPage, 1), totalPages);
    if (type === "pending") pendingPage = safePage;
    else completedPage = safePage;

    const start = (safePage - 1) * ITEMS_PER_PAGE;
    const paginatedItems = filteredTasks.slice(start, start + ITEMS_PER_PAGE);

    tableBody.innerHTML = "";

    if (paginatedItems.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="4" style="text-align:center; color: var(--text-muted); padding: 2rem;">No ${type} tasks found</td></tr>`;
    } else {
        paginatedItems.forEach((task) => {
            const row = document.createElement("tr");

            if (type === "pending") {
                row.innerHTML = `
                            <td>#${task.id.toString().slice(-4)}</td>
                            <td>${task.text}</td>
                            <td>${task.dateAdded}</td>
                            <td>
                                <button class="btn-action btn-complete" onclick="markCompleted(${task.id})" title="Mark Done">✔</button>
                                <button class="btn-action btn-edit" onclick="openEditModal(${task.id})" title="Edit">✎</button>
                                <button class="btn-action btn-delete" onclick="deleteTask(${task.id})" title="Delete">🗑</button>
                            </td>
                        `;
            } else {
                row.innerHTML = `
                            <td>#${task.id.toString().slice(-4)}</td>
                            <td style="text-decoration: line-through; color: var(--text-muted);">${task.text}</td>
                            <td>${task.dateCompleted}</td>
                            <td>
                                <button class="btn-action btn-delete" onclick="deleteTask(${task.id})" title="Delete">🗑</button>
                            </td>
                        `;
            }
            tableBody.appendChild(row);
        });
    }
    renderPaginationControls(paginationDiv, safePage, totalPages, type);
}

function renderPaginationControls(container, currentPage, totalPages, type) {
    container.innerHTML = "";

    const prevBtn = document.createElement("button");
    prevBtn.innerText = "<";
    prevBtn.className = "page-btn";
    prevBtn.disabled = currentPage === 1;
    prevBtn.onclick = () => changePage(type, -1);

    const pageInfo = document.createElement("span");
    pageInfo.innerText = `${currentPage} / ${totalPages}`;
    pageInfo.style.fontSize = "0.9rem";
    pageInfo.style.color = "var(--text-muted)";
    pageInfo.style.display = "flex";
    pageInfo.style.alignItems = "center";

    const nextBtn = document.createElement("button");
    nextBtn.innerText = ">";
    nextBtn.className = "page-btn";
    nextBtn.disabled = currentPage === totalPages;
    nextBtn.onclick = () => changePage(type, 1);

    container.append(prevBtn, pageInfo, nextBtn);
}

function changePage(type, direction) {
    if (type === "pending") pendingPage += direction;
    else completedPage += direction;
    renderTable(type);
}

function saveAndRender() {
    localStorage.setItem("proTaskerData", JSON.stringify(tasks));
    renderAll();
}

function handleEnter(e) {
    if (e.key === "Enter") addTask();
}

function toggleTheme() {
    const html = document.documentElement;
    const current = html.getAttribute("data-theme");
    const newTheme = current === "dark" ? "light" : "dark";
    html.setAttribute("data-theme", newTheme);
    localStorage.setItem("proTaskerTheme", newTheme);
}

function loadTheme() {
    const savedTheme = localStorage.getItem("proTaskerTheme");
    if (savedTheme) {
        document.documentElement.setAttribute("data-theme", savedTheme);
    }
}
