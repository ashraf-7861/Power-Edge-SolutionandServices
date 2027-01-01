        const express = require("express");
const cors = require("cors");
const path = require("path");
const { Pool } = require("pg");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Serve static frontend files (service.html & images)
app.use(express.static(path.join(__dirname, "public")));

// PostgreSQL connection pool
const pool = new Pool({
    host: process.env.DB_HOST || "db",
    port: Number(process.env.DB_PORT) || 5432,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
});

// Default route -> service.html
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "service.html"));
});

// Health check
app.get("/api/health", async (req, res) => {
    try {
        await pool.query("SELECT 1");
        res.json({ status: "ok", database: "connected" });
    } catch (err) {
        res.status(500).json({ status: "error", message: err.message });
    }
});

// Save a new customer enquiry
app.post("/api/enquiries", async (req, res) => {
    const { name, phone, email, service, message } = req.body;

    if (!name || !phone || !email || !service || !message) {
        return res.status(400).json({ error: "All fields are required." });
    }
    if (!/^[0-9]{10}$/.test(phone)) {
        return res.status(400).json({ error: "Enter a valid 10-digit mobile number." });
    }

    try {
        const result = await pool.query(
            `INSERT INTO enquiries (name, phone, email, service, message)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING id, created_at`,
            [name, phone, email, service, message]
        );
        res.status(201).json({ success: true, enquiry: result.rows[0] });
    } catch (err) {
        console.error("Error saving enquiry:", err);
        res.status(500).json({ error: "Database error while saving enquiry." });
    }
});

// View saved enquiries (for admin check)
app.get("/api/enquiries", async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT * FROM enquiries ORDER BY created_at DESC LIMIT 100"
        );
        res.json(result.rows);
    } catch (err) {
        console.error("Error fetching enquiries:", err);
        res.status(500).json({ error: "Database error while fetching enquiries." });
    }
});

// Save a calculator estimate
app.post("/api/estimates", async (req, res) => {
    const { appliances, backupHours, totalItems, totalWatts } = req.body;

    if (!Array.isArray(appliances) || typeof backupHours !== "number") {
        return res.status(400).json({ error: "Invalid estimate payload." });
    }

    try {
        const result = await pool.query(
            `INSERT INTO estimates (appliances, backup_hours, total_items, total_watts)
             VALUES ($1, $2, $3, $4)
             RETURNING id, created_at`,
            [JSON.stringify(appliances), backupHours, totalItems || 0, totalWatts || 0]
        );
        res.status(201).json({ success: true, estimate: result.rows[0] });
    } catch (err) {
        console.error("Error saving estimate:", err);
        res.status(500).json({ error: "Database error while saving estimate." });
    }
});

app.listen(PORT, () => {
    console.log(`Power Edge server running on http://localhost:${PORT}`);
});