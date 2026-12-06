import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const cloudinaryUploadImage = async (fileToUpload: string) => {
  try {
    const data = await cloudinary.uploader.upload(fileToUpload, {
      resource_type: "auto",
      transformation: [
        {
          quality: "auto:good",
          fetch_format: "auto",
        },
      ],
      format: "webp",
      quality: 80,
      width: 1200,
      crop: "limit",
    });
    return data;
  } catch (error: any) {
    console.error("Cloudinary upload error:", error);
    throw new Error("Internal Server Error (Cloudinary) ");
  }
};

const cloudinaryUploadOptimizedImage = async (fileToUpload: string, options = {}) => {
  try {
    const defaultOptions = {
      quality: 75,
      width: 1200,
      format: "webp",
      crop: "limit",
      resource_type: "image",
    };

    const uploadOptions = { ...defaultOptions, ...options };

    const data = await cloudinary.uploader.upload(fileToUpload, {
      resource_type: "image",
      transformation: [
        {
          width: uploadOptions.width,
          crop: uploadOptions.crop,
          quality: uploadOptions.quality,
          fetch_format: uploadOptions.format,
        },
      ],
    });

    return {
      ...data,
      // use the https delivery URL so covers are not blocked as mixed content
      optimized_url: (data.secure_url || data.url).replace(
        /\.(jpg|jpeg|png)$/,
        ".webp",
      ),
    };
  } catch (error: any) {
    console.error("Cloudinary optimized upload error:", error);
    throw error;
  }
};

const cloudinaryRemoveImage = async (imagePublicId: string) => {
  try {
    const result = await cloudinary.uploader.destroy(imagePublicId);
    return result;
  } catch (error: any) {
    throw new Error("Internal Server Error (Cloudinary) ");
  }
};
const cloudinaryRemoveMultipleImage = async (publicIds: string[]) => {
  try {
    const result = await cloudinary.api.delete_resources(publicIds);
    return result;
  } catch (error: any) {
    throw new Error("Internal Server Error (Cloudinary) ");
  }
};

export { cloudinaryUploadImage, cloudinaryUploadOptimizedImage, cloudinaryRemoveImage, cloudinaryRemoveMultipleImage, };
