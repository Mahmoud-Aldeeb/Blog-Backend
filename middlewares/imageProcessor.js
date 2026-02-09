const sharp = require("sharp");
const fs = require("fs");
const path = require("path");

/**
 * معالجة الصور وتحويلها إلى WebP مع تقليل الحجم
 */
const processImage = async (inputPath, options = {}) => {
  try {
    console.log(`Processing image: ${inputPath}`);

    // التحقق من وجود الملف
    if (!fs.existsSync(inputPath)) {
      throw new Error(`Input file does not exist: ${inputPath}`);
    }

    // التحقق من أن الملف قابل للقراءة
    try {
      fs.accessSync(inputPath, fs.constants.R_OK);
    } catch (accessError) {
      throw new Error(`Cannot read input file: ${inputPath}`);
    }

    const defaultOptions = {
      quality: 80,
      maxWidth: 1200,
      maxHeight: 1200,
      fit: "inside",
    };

    const config = { ...defaultOptions, ...options };

    // إنشاء اسم الملف المؤقت
    const tempDir = path.dirname(inputPath);
    const tempFileName = `optimized-${Date.now()}-${Math.random().toString(36).substr(2, 9)}.webp`;
    const tempPath = path.join(tempDir, tempFileName);

    console.log(`Optimizing to: ${tempPath}`);

    // قراءة الملف الأصلي
    const imageBuffer = fs.readFileSync(inputPath);

    // معالجة الصورة باستخدام sharp
    const processedImage = await sharp(imageBuffer)
      .rotate() // تصحيح الاتجاه التلقائي
      .resize({
        width: config.maxWidth,
        height: config.maxHeight,
        fit: config.fit,
        withoutEnlargement: true,
      })
      .webp({
        quality: config.quality,
        effort: 4,
      })
      .toBuffer();

    // حفظ الملف المعالج
    fs.writeFileSync(tempPath, processedImage);

    console.log(
      `Image processed successfully: ${tempPath}, size: ${processedImage.length} bytes`,
    );

    return tempPath;
  } catch (error) {
    console.error("Image processing error:", error);

    // إعادة الخطأ مع معلومات إضافية
    throw new Error(`Failed to process image: ${error.message}`);
  }
};

/**
 * تحقق من حجم الصورة
 */
const validateImageSize = (filePath, maxSizeMB = 10) => {
  console.log(`Validating image size: ${filePath}`);

  if (!fs.existsSync(filePath)) {
    throw new Error(`File does not exist: ${filePath}`);
  }

  const stats = fs.statSync(filePath);
  const fileSizeInMB = stats.size / (1024 * 1024);

  console.log(`File size: ${fileSizeInMB.toFixed(2)}MB`);

  if (fileSizeInMB > maxSizeMB) {
    throw new Error(
      `Image size (${fileSizeInMB.toFixed(2)}MB) exceeds ${maxSizeMB}MB limit`,
    );
  }

  return true;
};

/**
 * الحصول على معلومات الصورة
 */
const getImageInfo = async (filePath) => {
  try {
    if (!fs.existsSync(filePath)) {
      console.warn(`File does not exist for info: ${filePath}`);
      return null;
    }

    const metadata = await sharp(filePath).metadata();
    return {
      format: metadata.format,
      width: metadata.width,
      height: metadata.height,
      size: metadata.size,
      hasAlpha: metadata.hasAlpha,
      space: metadata.space,
      channels: metadata.channels,
    };
  } catch (error) {
    console.error("Failed to get image info:", error);
    return null;
  }
};

/**
 * تنظيف الملفات المؤقتة
 */
const cleanupTempFiles = (filePaths) => {
  console.log(`Cleaning up ${filePaths.length} temp files`);

  filePaths.forEach((filePath) => {
    if (filePath && fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
        console.log(`Deleted temp file: ${filePath}`);
      } catch (error) {
        console.warn(`Failed to delete temp file: ${filePath}`, error);
      }
    }
  });
};

module.exports = {
  processImage,
  validateImageSize,
  getImageInfo,
  cleanupTempFiles,
};
