const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const authMiddleware = require("../middleware/authMiddleware");
const { simplifyDocument } = require("../controllers/documentController");

const router = express.Router();

// Ensure temporary uploads directory exists
const uploadDir = path.join(__dirname, "..", "temp_uploads");
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

// Configure temporary disk storage
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
        const safeExt = path.extname(file.originalname).toLowerCase();
        cb(null, `doc-${uniqueSuffix}${safeExt}`);
    }
});

// Configure file filter: strictly allow PDF extensions and PDF MIME types
const fileFilter = (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const isPdfExt = ext === ".pdf";
    const isPdfMime =
        file.mimetype === "application/pdf" ||
        file.mimetype === "application/x-pdf" ||
        file.mimetype === "application/acrobat";

    if (!isPdfExt || !isPdfMime) {
        const err = new Error("Only PDF documents (.pdf) are supported.");
        err.statusCode = 400;
        err.code = "INVALID_FILE_TYPE";
        return cb(err, false);
    }

    cb(null, true);
};

// 10 MB maximum upload limit
const upload = multer({
    storage,
    limits: {
        fileSize: 10 * 1024 * 1024 // 10 MB
    },
    fileFilter
});

// Multer error handling wrapper middleware
const handleUpload = (req, res, next) => {
    const uploadSingle = upload.single("document");

    uploadSingle(req, res, (err) => {
        if (err) {
            if (err instanceof multer.MulterError) {
                if (err.code === "LIMIT_FILE_SIZE") {
                    return res.status(413).json({
                        success: false,
                        message: "The uploaded file exceeds the 10 MB limit. Please upload a smaller document.",
                        code: "FILE_TOO_LARGE"
                    });
                }
                return res.status(400).json({
                    success: false,
                    message: `File upload error: ${err.message}`,
                    code: err.code
                });
            }

            return res.status(err.statusCode || 400).json({
                success: false,
                message: err.message || "Failed to process file upload.",
                code: err.code || "UPLOAD_ERROR"
            });
        }
        next();
    });
};

// Route: POST /api/documents/simplify (Authenticated)
router.post("/simplify", authMiddleware, handleUpload, simplifyDocument);

module.exports = router;
