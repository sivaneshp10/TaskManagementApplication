const API_URL = "http://localhost:5000/api";

let token = localStorage.getItem("token");

// ==============================
// Page Load
// ==============================

document.addEventListener("DOMContentLoaded", () => {

    if (token) {
        showTaskSection();
        loadTasks();
    }

});

// ==============================
// Register
// ==============================

async function register() {

    const name = document.getElementById("register-name").value;
    const email = document.getElementById("register-email").value;
    const password = document.getElementById("register-password").value;

    const message = document.getElementById("register-message");

    if (!name || !email || !password) {
        message.textContent = "Please fill all fields.";
        return;
    }

    try {

        const response = await fetch(`${API_URL}/register`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                name,
                email,
                password
            })
        });

        const data = await response.json();

        message.textContent = data.message;

        if (response.ok) {

            document.getElementById("register-name").value = "";
            document.getElementById("register-email").value = "";
            document.getElementById("register-password").value = "";

        }

    } catch (error) {

        message.textContent = "Unable to connect to server.";

        console.error(error);

    }

}

// ==============================
// Login
// ==============================

async function login() {

    const email = document.getElementById("login-email").value;
    const password = document.getElementById("login-password").value;

    const message = document.getElementById("login-message");

    if (!email || !password) {
        message.textContent = "Please enter email and password.";
        return;
    }

    try {

        const response = await fetch(`${API_URL}/login`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                email,
                password
            })
        });

        const data = await response.json();

        if (!response.ok) {

            message.textContent = data.message;

            return;
        }

        token = data.token;

        localStorage.setItem("token", token);

        message.textContent = "Login successful!";

        showTaskSection();

        loadTasks();

    } catch (error) {

        message.textContent = "Unable to connect to server.";

        console.error(error);

    }

}

// ==============================
// Show Task Section
// ==============================

function showTaskSection() {

    document.getElementById("auth-section").style.display = "none";

    document.getElementById("task-section").style.display = "block";

}

// ==============================
// Logout
// ==============================

function logout() {

    localStorage.removeItem("token");

    token = null;

    document.getElementById("auth-section").style.display = "grid";

    document.getElementById("task-section").style.display = "none";

}

// ==============================
// Create Task
// ==============================

async function createTask() {

    const title = document.getElementById("task-title").value;
    const description = document.getElementById("task-description").value;
    const status = document.getElementById("task-status").value;
    const due_date = document.getElementById("task-due-date").value;

    const message = document.getElementById("task-message");

    if (!title) {

        message.textContent = "Task title is required.";

        return;
    }

    try {

        const response = await fetch(`${API_URL}/tasks`, {

            method: "POST",

            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },

            body: JSON.stringify({
                title,
                description,
                status,
                due_date
            })

        });

        const data = await response.json();

        message.textContent = data.message;

        if (response.ok) {

            document.getElementById("task-title").value = "";
            document.getElementById("task-description").value = "";
            document.getElementById("task-status").value = "Pending";
            document.getElementById("task-due-date").value = "";

            loadTasks();

        }

    } catch (error) {

        message.textContent = "Unable to connect to server.";

        console.error(error);

    }

}

// ==============================
// Load Tasks
// ==============================

async function loadTasks() {

    try {

        const response = await fetch(`${API_URL}/tasks`, {

            method: "GET",

            headers: {
                "Authorization": `Bearer ${token}`
            }

        });

        const data = await response.json();

        if (!response.ok) {

            console.error(data.message);

            return;
        }

        displayTasks(data.tasks);

    } catch (error) {

        console.error("Error loading tasks:", error);

    }

}

// ==============================
// Display Tasks
// ==============================

function displayTasks(tasks) {

    const container = document.getElementById("tasks-container");

    container.innerHTML = "";

    if (tasks.length === 0) {

        container.innerHTML = "<p>No tasks available.</p>";

        return;
    }

    tasks.forEach(task => {

        const card = document.createElement("div");

        card.className = "task-card";

        card.innerHTML = `
            <h3>${escapeHtml(task.title)}</h3>

            <p>
                <strong>Description:</strong>
                ${escapeHtml(task.description || "No description")}
            </p>

            <p class="status">
                <strong>Status:</strong>
                ${escapeHtml(task.status)}
            </p>

            <p>
                <strong>Due Date:</strong>
                ${task.due_date ? task.due_date.substring(0, 10) : "No due date"}
            </p>

            <div class="task-buttons">

                <button onclick="editTask(${task.id})">
                    Edit
                </button>

                <button
                    class="delete-btn"
                    onclick="deleteTask(${task.id})">
                    Delete
                </button>

            </div>
        `;

        container.appendChild(card);

    });

}

// ==============================
// Edit Task
// ==============================

async function editTask(taskId) {

    const title = prompt("Enter new task title:");

    if (title === null) {
        return;
    }

    if (!title.trim()) {

        alert("Task title is required.");

        return;
    }

    const description = prompt("Enter new description:");

    if (description === null) {
        return;
    }

    const status = prompt(
        "Enter status: Pending, In Progress, or Completed"
    );

    if (status === null) {
        return;
    }

    const due_date = prompt(
        "Enter due date (YYYY-MM-DD), or leave empty:"
    );

    if (due_date === null) {
        return;
    }

    try {

        const response = await fetch(
            `${API_URL}/tasks/${taskId}`,
            {
                method: "PUT",

                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },

                body: JSON.stringify({
                    title,
                    description,
                    status,
                    due_date: due_date || null
                })
            }
        );

        const data = await response.json();

        alert(data.message);

        if (response.ok) {

            loadTasks();

        }

    } catch (error) {

        console.error(error);

        alert("Unable to connect to server.");

    }

}

// ==============================
// Delete Task
// ==============================

async function deleteTask(taskId) {

    const confirmation = confirm(
        "Are you sure you want to delete this task?"
    );

    if (!confirmation) {
        return;
    }

    try {

        const response = await fetch(
            `${API_URL}/tasks/${taskId}`,
            {
                method: "DELETE",

                headers: {
                    "Authorization": `Bearer ${token}`
                }
            }
        );

        const data = await response.json();

        alert(data.message);

        if (response.ok) {

            loadTasks();

        }

    } catch (error) {

        console.error(error);

        alert("Unable to connect to server.");

    }

}

// ==============================
// HTML Safety
// ==============================

function escapeHtml(value) {

    const div = document.createElement("div");

    div.textContent = value;

    return div.innerHTML;

}