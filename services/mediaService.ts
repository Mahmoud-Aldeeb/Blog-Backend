import { cleanupTempFiles, processImage, validateImageSize } from "../utils/imageProcessing";
import { removeImage, removeImages, uploadImage, uploadOptimizedImage } from "../utils/cloudinary";
import type { StoredImage } from "../domain/dto";

const MAX_UPLOAD_MB = 15;

/** Post covers: shrink, convert to webp, then store. */
export const storePostCover = async (filePath: string): Promise<StoredImage> => {
  validateImageSize(filePath, MAX_UPLOAD_MB);
  const optimizedPath = await processImage(filePath, {
    quality: 80,
    maxWidth: 1200,
    maxHeight: 1200,
  });
  try {
    const uploaded = await uploadOptimizedImage(optimizedPath, { quality: 75, width: 1200 });
    return {
      url: uploaded.optimizedUrl || uploaded.secureUrl,
      publicId: uploaded.publicId,
      format: "webp",
      dimensions: { width: uploaded.width, height: uploaded.height },
    };
  } finally {
    cleanupTempFiles([optimizedPath]);
  }
};

/** Profile photos: smaller than a cover, so a lighter ceiling. */
export const storeProfilePhoto = async (
  filePath: string
): Promise<{ url: string; publicId: string | null }> => {
  const optimizedPath = await processImage(filePath, {
    maxWidth: 800,
    maxHeight: 800,
    quality: 82,
  });
  try {
    const uploaded = await uploadImage(optimizedPath);
    return { url: uploaded.secureUrl, publicId: uploaded.publicId };
  } finally {
    cleanupTempFiles([optimizedPath]);
  }
};

export const discardImage = removeImage;
export const discardImages = removeImages;
export const discardTempFiles = cleanupTempFiles;
