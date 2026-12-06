import { v2 as cloudinary } from "cloudinary";
import { cloudinaryCredentials } from "../config/env";

/** The SDK is configured on first use so it always sees the current env. */
const client = (): typeof cloudinary => {
  const { cloudName, apiKey, apiSecret } = cloudinaryCredentials();
  cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret });
  return cloudinary;
};

export type UploadedImage = {
  url: string;
  secureUrl: string;
  publicId: string;
  width?: number;
  height?: number;
  /** https URL rewritten to webp, so covers are never blocked as mixed content. */
  optimizedUrl: string;
};

const toUploadedImage = (data: {
  url?: string;
  secure_url?: string;
  public_id: string;
  width?: number;
  height?: number;
}): UploadedImage => {
  const secure = data.secure_url || data.url || "";
  return {
    url: secure,
    secureUrl: secure,
    publicId: data.public_id,
    width: data.width,
    height: data.height,
    optimizedUrl: secure.replace(/\.(jpg|jpeg|png)$/, ".webp"),
  };
};

export const uploadImage = async (filePath: string): Promise<UploadedImage> => {
  try {
    const data = await client().uploader.upload(filePath, {
      resource_type: "auto",
      transformation: [{ quality: "auto:good", fetch_format: "auto" }],
      format: "webp",
      quality: 80,
      width: 1200,
      crop: "limit",
    });
    return toUploadedImage(data);
  } catch (error) {
    console.error("Cloudinary upload error:", error);
    throw new Error("Internal Server Error (Cloudinary) ");
  }
};

export const uploadOptimizedImage = async (
  filePath: string,
  options: { quality?: number; width?: number } = {}
): Promise<UploadedImage> => {
  try {
    const data = await client().uploader.upload(filePath, {
      resource_type: "image",
      transformation: [
        {
          width: options.width ?? 1200,
          crop: "limit",
          quality: options.quality ?? 75,
          fetch_format: "webp",
        },
      ],
    });
    return toUploadedImage(data);
  } catch (error) {
    console.error("Cloudinary optimized upload error:", error);
    throw error;
  }
};

export const removeImage = async (imagePublicId: string) => {
  try {
    return await client().uploader.destroy(imagePublicId);
  } catch {
    throw new Error("Internal Server Error (Cloudinary) ");
  }
};

export const removeImages = async (publicIds: string[]) => {
  try {
    return await client().api.delete_resources(publicIds);
  } catch {
    throw new Error("Internal Server Error (Cloudinary) ");
  }
};
