const path = require("path");
const fs = require("fs");
const multer = require("multer");

const isVercel = !!process.env.VERCEL;
const uploadDir = isVercel ? "/tmp" : path.join(__dirname, "../images");

if (!isVercel && !fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

console.log(`Upload directory: ${uploadDir}`);

const photoStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    console.log(`Saving file to: ${uploadDir}`); // للتتبع
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    if (file) {
      const timestamp = Date.now();
      const originalName = path.parse(file.originalname).name;
      const safeName = originalName.replace(/[^a-zA-Z0-9]/g, "-");
      const extension = path.extname(file.originalname).toLowerCase();
      const filename = `${timestamp}-${safeName}${extension}`;

      console.log(`Generated filename: ${filename}`); // للتتبع
      cb(null, filename);
    } else {
      console.error("No file provided to multer");
      cb(new Error("No file provided"), false);
    }
  },
});

// تحقق مبسط من الملفات
const fileFilter = (req, file, cb) => {
  console.log(
    `Processing file: ${file.originalname}, mimetype: ${file.mimetype}`,
  ); // للتتبع

  // التحقق من نوع الملف
  if (!file.mimetype.startsWith("image")) {
    console.error(`Invalid file type: ${file.mimetype}`);
    return cb(new Error("Only image files are allowed!"), false);
  }

  // التحقق من الامتدادات المسموحة
  const allowedExtensions = [".jpg", ".jpeg", ".png", ".gif", ".webp", ".bmp"];
  const fileExtension = path.extname(file.originalname).toLowerCase();

  if (!allowedExtensions.includes(fileExtension)) {
    console.error(`Invalid file extension: ${fileExtension}`);
    return cb(new Error(`File type ${fileExtension} is not allowed!`), false);
  }

  cb(null, true);
};

const photoUpload = multer({
  storage: photoStorage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 15 * 1024 * 1024, // 15MB كحد أقصى
    files: 1,
  },
});

// Middleware للتحقق من نجاح التحميل
const handleUploadErrors = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    console.error("Multer error:", err.message);
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({ message: "File size exceeds 15MB limit" });
    }
    return res.status(400).json({ message: err.message });
  } else if (err) {
    console.error("Upload error:", err.message);
    return res.status(400).json({ message: err.message });
  }
  next();
};

module.exports = {
  photoUpload,
  handleUploadErrors,
  uploadDir, // تصدير للمسار للاستخدام في أماكن أخرى
};
