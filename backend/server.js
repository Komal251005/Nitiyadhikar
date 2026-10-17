const express = require("express");
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const cors = require("cors");

const authRoutes = require("./routes/authRoutes");
const documentRoutes = require("./routes/documentRoutes");

dotenv.config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/api/documents", documentRoutes);

// Test & Health routes
app.get("/", (req, res) => {
    res.send("Nityadhikar backend is running!");
});

app.get("/api/health", (req, res) => {
    const dbStates = { 0: "disconnected", 1: "connected", 2: "connecting", 3: "disconnecting" };
    res.json({
        status: "ok",
        server: "running",
        database: dbStates[mongoose.connection.readyState] || "unknown",
        aiProvider: process.env.AI_PROVIDER || "gemini",
        geminiConfigured: !!process.env.GEMINI_API_KEY,
        geminiModel: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite"
    });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});

// Connect MongoDB
if (process.env.MONGO_URI) {
    mongoose.connect(process.env.MONGO_URI)
        .then(() => {
            console.log("MongoDB connected successfully");
        })
        .catch((error) => {
            console.error("MongoDB connection failed:", error.message);
            console.warn("Atlas tip: Ensure your IP is added to MongoDB Atlas Network Access whitelist.");
        });
} else {
    console.warn("MONGO_URI not configured in .env");
}