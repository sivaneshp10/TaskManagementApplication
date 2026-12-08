const express = require("express");
const cors = require("cors");
const mysql = require("mysql2");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
require("dotenv").config();

const app = express();

app.use(cors());
app.use(express.json());

// ==============================
// MySQL Connection
// ==============================

const db = mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: process.env.DB_PORT
});

db.connect((err) => {
    if (err) {
        console.log("MySQL Error:", err.message);
    } else {
        console.log("MySQL Connected");
    }
});

// ==============================
// User Registration
// ==============================

app.post("/api/register", async (req, res) => {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
        return res.status(400).json({
            message: "All fields are required"
        });
    }

    try {
        const hashedPassword = await bcrypt.hash(password, 10);

        const sql = `
            INSERT INTO users (name, email, password)
            VALUES (?, ?, ?)
        `;

        db.query(
            sql,
            [name, email, hashedPassword],
            (err, result) => {
                if (err) {
                    if (err.code === "ER_DUP_ENTRY") {
                        return res.status(400).json({
                            message: "Email already registered"
                        });
                    }

                    console.log("Database Error:", err.message);

                    return res.status(500).json({
                        message: "Database error"
                    });
                }

                res.status(201).json({
                    message: "User registered successfully",
                    userId: result.insertId
                });
            }
        );

    } catch (error) {
        console.log("Server Error:", error.message);

        res.status(500).json({
            message: "Server error"
        });
    }
});

// ==============================
// User Login
// ==============================

app.post("/api/login", async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({
            message: "Email and password are required"
        });
    }

    const sql = "SELECT * FROM users WHERE email = ?";

    db.query(sql, [email], async (err, results) => {
        if (err) {
            console.log("Database Error:", err.message);

            return res.status(500).json({
                message: "Database error"
            });
        }

        if (results.length === 0) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        const user = results[0];

        try {
            const passwordMatch = await bcrypt.compare(
                password,
                user.password
            );

            if (!passwordMatch) {
                return res.status(401).json({
                    message: "Invalid email or password"
                });
            }

            const token = jwt.sign(
                {
                    id: user.id,
                    email: user.email
                },
                process.env.JWT_SECRET || "task_management_secret",
                {
                    expiresIn: "1d"
                }
            );

            res.json({
                message: "Login successful",
                token: token,
                user: {
                    id: user.id,
                    name: user.name,
                    email: user.email
                }
            });

        } catch (error) {
            console.log("Login Error:", error.message);

            res.status(500).json({
                message: "Server error"
            });
        }
    });
});

// ==============================
// JWT Authentication Middleware
// ==============================

const authenticateToken = (req, res, next) => {
    const authHeader = req.headers["authorization"];

    const token = authHeader && authHeader.split(" ")[1];

    if (!token) {
        return res.status(401).json({
            message: "Access token required"
        });
    }

    jwt.verify(
        token,
        process.env.JWT_SECRET || "task_management_secret",
        (err, user) => {
            if (err) {
                return res.status(403).json({
                    message: "Invalid or expired token"
                });
            }

            req.user = user;
            next();
        }
    );
};

// ==============================
// Protected Test Route
// ==============================

app.get("/api/profile", authenticateToken, (req, res) => {
    res.json({
        message: "Authentication successful",
        user: req.user
    });
});

// ==============================
// Create Task
// ==============================

app.post("/api/tasks", authenticateToken, (req, res) => {
    const { title, description, status, due_date } = req.body;

    if (!title) {
        return res.status(400).json({
            message: "Task title is required"
        });
    }

    const sql = `
        INSERT INTO tasks
        (user_id, title, description, status, due_date)
        VALUES (?, ?, ?, ?, ?)
    `;

    db.query(
        sql,
        [
            req.user.id,
            title,
            description || null,
            status || "Pending",
            due_date || null
        ],
        (err, result) => {
            if (err) {
                console.log("Database Error:", err.message);

                return res.status(500).json({
                    message: "Database error"
                });
            }

            res.status(201).json({
                message: "Task created successfully",
                taskId: result.insertId
            });
        }
    );
});

// ==============================
// Get User Tasks
// ==============================

app.get("/api/tasks", authenticateToken, (req, res) => {

    const sql = `
        SELECT
            id,
            title,
            description,
            status,
            DATE_FORMAT(due_date, '%Y-%m-%d') AS due_date,
            created_at,
            updated_at
        FROM tasks
        WHERE user_id = ?
        ORDER BY created_at DESC
    `;

    db.query(sql, [req.user.id], (err, results) => {

        if (err) {
            console.log("Database Error:", err.message);

            return res.status(500).json({
                message: "Database error"
            });
        }

        res.json({
            message: "Tasks retrieved successfully",
            tasks: results
        });
    });
});

// ==============================
// Update Task
// ==============================

app.put("/api/tasks/:id", authenticateToken, (req, res) => {

    const taskId = req.params.id;

    const { title, description, status, due_date } = req.body;

    if (!title) {
        return res.status(400).json({
            message: "Task title is required"
        });
    }

    const sql = `
        UPDATE tasks
        SET
            title = ?,
            description = ?,
            status = ?,
            due_date = ?
        WHERE id = ?
        AND user_id = ?
    `;

    db.query(
        sql,
        [
            title,
            description || null,
            status || "Pending",
            due_date || null,
            taskId,
            req.user.id
        ],
        (err, result) => {

            if (err) {
                console.log("Database Error:", err.message);

                return res.status(500).json({
                    message: "Database error"
                });
            }

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    message: "Task not found"
                });
            }

            res.json({
                message: "Task updated successfully"
            });
        }
    );
});

// ==============================
// Delete Task
// ==============================

app.delete("/api/tasks/:id", authenticateToken, (req, res) => {

    const taskId = req.params.id;

    const sql = `
        DELETE FROM tasks
        WHERE id = ?
        AND user_id = ?
    `;

    db.query(
        sql,
        [taskId, req.user.id],
        (err, result) => {

            if (err) {
                console.log("Database Error:", err.message);

                return res.status(500).json({
                    message: "Database error"
                });
            }

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    message: "Task not found"
                });
            }

            res.json({
                message: "Task deleted successfully"
            });
        }
    );
});

// ==============================
// Home Route
// ==============================

app.get("/", (req, res) => {
    res.json({
        message: "Task Management API is running!"
    });
});

// ==============================
// Start Server
// ==============================

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});