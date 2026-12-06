import fs from "fs";
import path from "path";
import asyncHandler from "../utils/asyncHandler";
import { Post, validationCreatePost, validationUpdatePost } from "../models/Post";
import { cloudinaryUploadImage, cloudinaryUploadOptimizedImage, cloudinaryRemoveImage } from "../utils/cloudinary";
import { Comment } from "../models/Comment";
import { User } from "../models/User";
import { processImage, validateImageSize, cleanupTempFiles } from "../middlewares/imageProcessor";

/**---------------------------------------------------
 * @desc Create New Post
 * @router /api/posts
 * @method Post
 * @access private (only logged in user)
  -----------------------------------------------------*/

export const createPostCtrl = asyncHandler(async (req, res) => {
  console.log("Create post request received");

  // 1. التحقق من وجود الملف بشكل أكثر دقة
  if (!req.file) {
    console.error("No file in request");
    return res.status(400).json({
      message: "No file uploaded",
      details:
        "Make sure you're sending the file with key 'image' in form-data",
    });
  }

  // التحقق من وجود مسار الملف
  if (!req.file.path) {
    console.error("File exists but no path property:", req.file);
    return res.status(400).json({
      message: "File path is missing",
      details: "The uploaded file doesn't have a valid path",
    });
  }

  // التحقق من أن الملف موجود فعلياً على الخادم
  if (!fs.existsSync(req.file.path)) {
    console.error("File does not exist at path:", req.file.path);
    return res.status(400).json({
      message: "Uploaded file not found on server",
      details: "The file may have been deleted or moved",
    });
  }

  // 2. التحقق من صحة البيانات
  const { error } = validationCreatePost(req.body);
  if (error) {
    // تنظيف الملف إذا كانت البيانات غير صالحة
    if (req.file && req.file.path && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    return res.status(400).json({
      message: error.details[0].message,
      field: error.details[0].path[0],
    });
  }

  try {
    const imagePath = req.file.path;
    console.log("Processing image at path:", imagePath);

    // 3. التحقق من حجم الصورة
    validateImageSize(imagePath, 15);

    // 4. معالجة الصورة وتحويلها إلى WebP
    console.log("Starting image processing...");
    const optimizedImagePath = await processImage(imagePath, {
      quality: 80,
      maxWidth: 1200,
      maxHeight: 1200,
    });
    console.log("Image processed, optimized path:", optimizedImagePath);
    // Remembered for the cleanup in the finally block below.
    req.optimizedImagePath = optimizedImagePath;

    // 5. رفع الصورة المحسنة إلى Cloudinary
    console.log("Uploading to Cloudinary...");
    const result = await cloudinaryUploadOptimizedImage(optimizedImagePath, {
      quality: 75,
      width: 1200,
    });
    console.log("Cloudinary upload successful, public ID:", result.public_id);

    // 6. إنشاء post جديد وحفظه في DB
    console.log("Creating post in database...");
    const post = await Post.create({
      title: req.body.title,
      description: req.body.description,
      excerpt: (req.body.excerpt || "").trim(),
      image: {
        url: result.optimized_url || result.secure_url,
        publicId: result.public_id,
        format: "webp",
        dimensions: {
          width: result.width,
          height: result.height,
        },
      },
      user: req.user._id,
      category: req.body.category,
    });
    console.log("Post created successfully:", post._id);

    // 7. إرسال الرد للعميل
    res.status(201).json({
      ...(post as any)._doc,
      imageSizeOptimized: true,
      format: "webp",
      message: "Post created successfully",
    });
  } catch (error: any) {
    console.error("Error creating post:", error);

    // إرسال رسالة خطأ مناسبة
    let errorMessage = "Error creating post";
    let statusCode = 500;

    if (error.message.includes("Cloudinary")) {
      errorMessage = "Error uploading image to storage";
      statusCode = 502;
    } else if (error.message.includes("processing")) {
      errorMessage = "Error processing image";
      statusCode = 422;
    }

    res.status(statusCode).json({
      message: errorMessage,
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  } finally {
    // 8. تنظيف الملفات المؤقتة
    console.log("Cleaning up temporary files...");
    try {
      const filesToCleanup = [];

      if (req.file && req.file.path && fs.existsSync(req.file.path)) {
        filesToCleanup.push(req.file.path);
      }

      // تنظيف الملف المحسن إذا كان موجوداً
      if (req.optimizedImagePath && fs.existsSync(req.optimizedImagePath)) {
        filesToCleanup.push(req.optimizedImagePath);
      }

      if (filesToCleanup.length > 0) {
        cleanupTempFiles(filesToCleanup);
        console.log(`Cleaned up ${filesToCleanup.length} temporary files`);
      }
    } catch (cleanupError) {
      console.warn("Failed to clean up some temp files:", cleanupError);
    }
  }
});
/**---------------------------------------------------
 * @desc Get All Posts (بديل أبسط)
 * @router /api/posts
 * @method GET
 * @access public 
 -----------------------------------------------------*/
export const getAllPostsCtrl = asyncHandler(async (req, res) => {
  const POST_PER_PAGE = 6;
  const { pageNumber, category } = req.query;

  const query: Record<string, unknown> = {};
  if (category) {
    query.category = category;
  }

  let postsQuery = Post.find(query)
    .sort({ createdAt: -1 })
    .populate("user", "-password")
    .lean(); // استخدام lean للحصول على objects عادية

  // تطبيق pagination
  if (pageNumber) {
    const skip = (Number(pageNumber) - 1) * POST_PER_PAGE;
    postsQuery = postsQuery.skip(skip).limit(POST_PER_PAGE);
  }

  const posts = await postsQuery;

  // One query for the whole page instead of one per post. With six posts the
  // old loop cost six round trips to the database on every feed request.
  const counts = posts.length
    ? await Comment.aggregate([
        { $match: { postId: { $in: posts.map((post) => post._id) } } },
        { $group: { _id: "$postId", count: { $sum: 1 } } },
      ])
    : [];
  const countByPost = new Map(
    counts.map((row) => [String(row._id), row.count])
  );

  const postsWithCommentCount = posts.map((post) => ({
    ...post,
    commentCount: countByPost.get(String(post._id)) || 0,
    comments: post.comments || [],
  }));

  // تحسين روابط الصور
  const optimizedPosts = postsWithCommentCount.map((post) => {
    if (post.image && post.image.url) {
      try {
        const url = post.image.url;
        // إذا كانت الصورة من Cloudinary، أضف التحسينات
        if (url.includes("cloudinary.com")) {
          const urlObj = new URL(url);
          if (!urlObj.searchParams.has("q_auto")) {
            urlObj.searchParams.set("q_auto", "good");
          }
          if (!urlObj.searchParams.has("f_auto")) {
            urlObj.searchParams.set("f_auto", "webp");
          }
          post.image.optimized_url = urlObj.toString();
        } else {
          post.image.optimized_url = url;
        }
      } catch (error: any) {
        post.image.optimized_url = post.image.url;
      }
    }
    return post;
  });

  res.status(200).json(optimizedPosts);
});

/**---------------------------------------------------
 * @desc Get Single Post
 * @router /api/posts/:id
 * @method GET
 * @access public 
  -----------------------------------------------------*/
export const getSinglePostCtrl = asyncHandler(async (req, res) => {
  const post = await Post.findById(req.params.id)
    .populate("user", "-password")
    // populate each comment's author so the comment shows the author's current
    // profile photo instead of the URL copied when the comment was written
    .populate({
      path: "comments",
      populate: { path: "user", select: "username profilePhoto" },
    })
    .populate("commentCount");
  if (!post) return res.status(404).json({ message: "Post not found" });
  res.status(200).json(post);
});

/**---------------------------------------------------
 * @desc Get Post Count
 * @router /api/posts/count
 * @method GET
 * @access public 
  -----------------------------------------------------*/
export const getPostCountCtrl = asyncHandler(async (req, res) => {
  const post = await Post.countDocuments();
  res.status(200).json(post);
});

/**---------------------------------------------------
 * @desc Delete Post 
 * @router /api/posts/:id
 * @method Delete
 * @access private (only admin or owner of the post)
  -----------------------------------------------------*/

export const deletePostCtrl = asyncHandler(async (req, res) => {
  const post = await Post.findById(req.params.id);
  if (!post) return res.status(404).json({ message: "Post not found" });

  if (req.user.isAdmin || req.user._id == post.user.toString()) {
    await Post.findByIdAndDelete(req.params.id);
    await cloudinaryRemoveImage(post.image.publicId as string);

    // @TODO - Delete all comments that belong to this post
    await Comment.deleteMany({ postId: post._id });

    res
      .status(200)
      .json({ message: "Post deleted successfully", postId: post._id });
  } else {
    res.status(401).json({ message: "Unauthorized" });
  }
});

/**---------------------------------------------------
 * @desc Update Post 
 * @router /api/posts/:id
 * @method PUT
 * @access private (only owner of the post)
  -----------------------------------------------------*/

export const updatePostCtrl = asyncHandler(async (req, res) => {
  // 1.validation
  const { error } = validationUpdatePost(req.body);
  if (error) return res.status(400).send(error.details[0].message);

  // 2. get the post from DB and check if post exist
  const post = await Post.findById(req.params.id);
  if (!post) return res.status(404).json({ message: "Post not found" });

  // 3. check if the user is the owner of the post
  if (req.user._id !== post.user.toString())
    return res
      .status(401)
      .json({ message: "access denied, you are not allowed" });

  // 4. update the post
  const fieldsToUpdate: Record<string, unknown> = {
    title: req.body.title,
    description: req.body.description,
    category: req.body.category,
  };
  if (typeof req.body.excerpt === "string") {
    fieldsToUpdate.excerpt = req.body.excerpt.trim();
  }

  const updatedPost = await Post.findByIdAndUpdate(
    req.params.id,
    { $set: fieldsToUpdate },
    { new: true },
  ).populate("user", "-password");

  // 5. send response to client
  res.status(200).json(updatedPost);
  // res.status(200).json({ message: "Post updated successfully", updatedPost });
});

/**---------------------------------------------------
 * @desc Update Post Image
 * @router /api/posts/upload-image/:id
 * @method PUT
 * @access private (only owner of the post)
 -----------------------------------------------------*/
export const updatePostImageCtrl = asyncHandler(async (req, res) => {
  // 1.validation
  if (!req.file) return res.status(400).json({ message: "No file uploaded" });

  // 2. get the post from DB and check if post exist
  const post = await Post.findById(req.params.id);
  if (!post) return res.status(404).json({ message: "Post not found" });

  // 3. check if the user is the owner of the post
  if (req.user._id !== post.user.toString()) {
    return res
      .status(401)
      .json({ message: "access denied, you are not allowed" });
  }

  try {
    const imagePath = req.file.path;

    // 4. تحقق من حجم الصورة
    validateImageSize(imagePath, 15);

    // 5. معالجة الصورة وتحويلها إلى WebP
    const optimizedImagePath = await processImage(imagePath, {
      quality: 80,
      maxWidth: 1200,
      maxHeight: 1200,
    });

    // 6. delete the old post Image from Cloudinary
    if (post.image && post.image.publicId) {
      await cloudinaryRemoveImage(post.image.publicId as string);
    }

    // 7. upload new optimized image
    const result = await cloudinaryUploadOptimizedImage(optimizedImagePath, {
      quality: 75,
      width: 1200,
    });

    // 8. update the image field in the db
    const updatedPost = await Post.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          image: {
            url: result.optimized_url || result.secure_url,
            publicId: result.public_id,
            format: "webp",
            dimensions: {
              width: result.width,
              height: result.height,
            },
          },
        },
      },
      { new: true },
    );

    // 9. send response to client
    res.status(200).json({
      ...(updatedPost as any)!._doc,
      imageSizeOptimized: true,
      format: "webp",
    });
  } catch (error: any) {
    console.error("Error updating post image:", error);
    res.status(500).json({
      message: "Error processing image",
      error: error.message,
    });
  } finally {
    // 10. تنظيف الملفات المؤقتة
    try {
      if (req.file && req.file.path) {
        cleanupTempFiles([req.file.path]);
        if (req.optimizedImagePath) {
          cleanupTempFiles([req.optimizedImagePath]);
        }
      }
    } catch (cleanupError) {
      console.warn("Failed to clean up temp files:", cleanupError);
    }
  }
});

/**---------------------------------------------------
 * @desc Toggle Like  
 * @router /api/posts/like/:id
 * @method PUT
 * @access private (only owner of the post)
  -----------------------------------------------------*/

export const toggleLikeCtrl = asyncHandler(async (req, res) => {
  const loggedInUser = req.user._id;
  const { id: postId } = req.params;
  let post = await Post.findById(postId);
  if (!post) return res.status(404).json({ message: "Post not found" });

  const isPostAlreadyLiked = post.likes.find(
    (user) => user.toString() === loggedInUser,
  );

  if (isPostAlreadyLiked) {
    post = await Post.findByIdAndUpdate(
      postId,
      {
        $pull: { likes: loggedInUser },
      },
      { new: true },
    );
  } else {
    post = await Post.findByIdAndUpdate(
      postId,
      {
        $push: { likes: loggedInUser },
      },
      { new: true },
    );
  }

  res.status(200).json(post);
});

const LIKERS_PER_PAGE = 30;

/**---------------------------------------------------
 * @desc People who liked this post
 * @router /api/posts/:id/likes?page=1
 * @method GET
 * @access public
  -----------------------------------------------------*/
export const getPostLikersCtrl = asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page as string, 10) || 1, 1);
  const item = await Post.findById(req.params.id).select("likes").lean();
  if (!item) return res.status(404).json({ message: "Post not found" });
  const ids = item.likes || [];
  const people = await User.find({ _id: { $in: ids } })
    .select("username profilePhoto bio")
    .sort({ username: 1 })
    .skip((page - 1) * LIKERS_PER_PAGE)
    .limit(LIKERS_PER_PAGE)
    .lean();
  res.status(200).json({ total: ids.length, page, people });
});

/**---------------------------------------------------
 * @desc Posts written by the people the reader follows
 * @router /api/posts/following?pageNumber=1
 * @method GET
 * @access private (logged in user)
  -----------------------------------------------------*/
export const getFollowingFeedCtrl = asyncHandler(async (req, res) => {
  const POST_PER_PAGE = 6;
  const page = Math.max(parseInt(req.query.pageNumber as string, 10) || 1, 1);

  const me = await User.findById(req.user._id).select("following").lean();
  const ids = me?.following || [];
  if (!ids.length) return res.status(200).json([]);

  const posts = await Post.find({ user: { $in: ids } })
    .sort({ createdAt: -1 })
    .skip((page - 1) * POST_PER_PAGE)
    .limit(POST_PER_PAGE)
    .populate("user", "-password")
    .lean();

  const counts = posts.length
    ? await Comment.aggregate([
        { $match: { postId: { $in: posts.map((post) => post._id) } } },
        { $group: { _id: "$postId", count: { $sum: 1 } } },
      ])
    : [];
  const countByPost = new Map(counts.map((row) => [String(row._id), row.count]));

  res.status(200).json(
    posts.map((post) => ({
      ...post,
      commentCount: countByPost.get(String(post._id)) || 0,
      comments: post.comments || [],
    }))
  );
});
