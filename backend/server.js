const express = require("express");
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const cors = require("cors");

const authRoutes = require("./routes/authRoutes");
const documentRoutes = require("./routes/documentRoutes");
const queryRoutes = require("./routes/queryRoutes");

dotenv.config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/api/documents", documentRoutes);
app.use("/api/query", queryRoutes);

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

// Connect MongoDB with automatic local fallback
const connectDB = async () => {
    const primaryUri = process.env.MONGO_URI;
    const localUri = "mongodb://127.0.0.1:27017/nityadhikar";

    if (!primaryUri) {
        console.warn("MONGO_URI not configured in .env");
        return;
    }

    try {
        await mongoose.connect(primaryUri, { serverSelectionTimeoutMS: 4000 });
        console.log("MongoDB connected successfully to primary database");
    } catch (primaryError) {
        console.error("Primary MongoDB connection failed:", primaryError.message);

        if (primaryUri !== localUri) {
            console.log("Attempting fallback connection to local MongoDB (127.0.0.1:27017)...");
            try {
                await mongoose.connect(localUri, { serverSelectionTimeoutMS: 3000 });
                console.log("MongoDB connected successfully to local fallback database (127.0.0.1:27017)!");
            } catch (fallbackError) {
                console.error("Local MongoDB fallback also failed:", fallbackError.message);
                console.warn("Atlas tip: Ensure your IP is added to MongoDB Atlas Network Access whitelist.");
            }
        }
    }
};

connectDB();