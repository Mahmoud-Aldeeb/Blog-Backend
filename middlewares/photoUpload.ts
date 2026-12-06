import path from "path";
import fs from "fs";
import multer from "multer";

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
      (cb as any)(new Error("No file provided"), false);
    }
  },
});

// تحقق مبسط من الملفات
const fileFilter = (req: any, file: any, cb: any) => {
  console.log(
    `Processing file: ${file.originalname}, mimetype: ${file.mimetype}`,
  ); // للتتبع

  // التحقق من نوع الملف
  if (!file.mimetype.startsWith("image")) {
    console.error(`Invalid file type: ${file.mimetype}`);
    return cb(new Error("Only image files can be uploaded."), false);
  }

  // التحقق من الامتدادات المسموحة
  const allowedExtensions = [".jpg", ".jpeg", ".png", ".gif", ".webp", ".bmp"];
  const fileExtension = path.extname(file.originalname).toLowerCase();

  if (!allowedExtensions.includes(fileExtension)) {
    console.error(`Invalid file extension: ${fileExtension}`);
    return cb(
      new Error(
        `Photos must be JPG, PNG, GIF, WebP or BMP. ${fileExtension} files are not accepted — export the photo as JPEG and try again.`,
      ),
      false,
    );
  }

  cb(null, true);
};

const photoUpload = multer({
  storage: photoStorage,
  fileFilter: fileFilter,
  limits: {
    // Vercel answers any request body over 4.5MB with a 413 before this code
    // runs, so a 15MB limit here never applied in production. 4MB keeps every
    // upload inside the platform limit and gives the user a real message.
    fileSize: 4 * 1024 * 1024,
    files: 1,
  },
});

// Middleware للتحقق من نجاح التحميل
// Every upload route must mount this after multer.single(); without it a
// rejected file becomes a 500 with no usable message for the client.
const handleUploadErrors = (err: any, req: any, res: any, next: any) => {
  if (!err) return next();

  if (err instanceof multer.MulterError) {
    console.error("Multer error:", err.code, err.message);
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({
        message: "That photo is too large. Please choose one under 4 MB.",
      });
    }
    if (err.code === "LIMIT_UNEXPECTED_FILE") {
      return res.status(400).json({
        message: `Unexpected file field "${err.field}". Send the photo as "image".`,
      });
    }
    if (err.code === "LIMIT_FILE_COUNT") {
      return res.status(400).json({ message: "Please upload one photo at a time." });
    }
    return res.status(400).json({ message: err.message });
  }

  console.error("Upload error:", err.message);
  return res
    .status(400)
    .json({ message: err.message || "The photo could not be uploaded." });
};

// تصدير للمسار للاستخدام في أماكن أخرى
export { photoUpload, handleUploadErrors, uploadDir };
