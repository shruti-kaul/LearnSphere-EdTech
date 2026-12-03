// -------------------------------------------------
// Secure PDF Upload Middleware (Multer)
// Stores PDFs outside public static directory.
// Access is strictly gated by entitlement routes.
// -------------------------------------------------

import multer from "multer";
import path from "path";
import fs from "fs";

const uploadDir = path.resolve(process.cwd(), "uploads", "pdfs");
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const safeName = file.originalname
      .replace(/[^a-zA-Z0-9._-]/g, "_")
      .replace(/\.pdf$/i, "");
    cb(null, `${Date.now()}-${safeName}.pdf`);
  },
});

export const uploadPdf = multer({
  storage,
  limits: {
    fileSize: 20 * 1024 * 1024, // 20 MB max
  },
  fileFilter: (_req, file, cb) => {
    const isPdfMime = file.mimetype === "application/pdf";
    const isPdfExt = path.extname(file.originalname).toLowerCase() === ".pdf";
    if (!isPdfMime && !isPdfExt) {
      cb(new Error("Only PDF files are allowed"));
      return;
    }
    cb(null, true);
  },
});

export const PDF_UPLOAD_DIR = uploadDir;
