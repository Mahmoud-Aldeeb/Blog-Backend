const asyncHandler = require("express-async-handler");
const { User } = require("../models/User");
const jwt = require("jsonwebtoken");
const { OAuth2Client } = require("google-auth-library");

/**---------------------------------------------------
 * @desc  Login google
 * @router /api/auth/google
 * @method POST
 * @access public
-----------------------------------------------------*/

module.exports.googleAuthCtrl = asyncHandler(async (req, res) => {
  const { googleToken } = req.body;

  if (!googleToken) {
    return res.status(400).json({
      message: "Google token is required",
    });
  }

  try {
    const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

    const ticket = await client.verifyIdToken({
      idToken: googleToken,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();

    console.log("✅ Google token verified:", payload.email);

    if (!payload.email_verified) {
      return res.status(400).json({
        message: "Email not verified by Google",
      });
    }

    const { sub: googleId, email, name, picture } = payload;

    let user = await User.findOne({ email: email });

    if (user) {
      user.googleId = googleId;
      user.googleEmail = email;
      user.googleName = name || user.username;
      if (picture) user.googlePicture = picture;
      user.authMethod = user.password ? "both" : "google";
      user.isAccountVerified = true;
      user.lastLogin = new Date();

      await user.save();
    } else {
      const username = name || email.split("@")[0].replace(/[^a-zA-Z0-9]/g, "");

      user = new User({
        username: username,
        email: email,
        googleId: googleId,
        googleEmail: email,
        googleName: name,
        googlePicture: picture,
        authMethod: "google",
        isAccountVerified: true,
        profilePhoto: {
          url:
            picture ||
            "https://media.istockphoto.com/id/512830984/photo/icon-man-on-a-white-background-3d-render.jpg?s=612x612&w=is&k=20&c=Gt5zB5VkyrCjJ-G-yBwa-O2mFgDHuUykth9FGnPlv4w=",
          publicId: null,
        },
      });

      try {
        await user.save();
      } catch (saveError) {
        console.error("❌ Save error:", saveError.message);

        if (saveError.name === "ValidationError") {
          user = new User({
            username: username,
            email: email,
            googleId: googleId,
            googleEmail: email,
            googleName: name,
            googlePicture: picture,
            authMethod: "google",
            isAccountVerified: true,
            password: "",
            profilePhoto: {
              url:
                picture ||
                "https://media.istockphoto.com/id/512830984/photo/icon-man-on-a-white-background-3d-render.jpg?s=612x612&w=is&k=20&c=Gt5zB5VkyrCjJ-G-yBwa-O2mFgDHuUykth9FGnPlv4w=",
              publicId: null,
            },
          });

          await user.save();
        } else {
          throw saveError;
        }
      }
    }

    const token = jwt.sign(
      {
        _id: user._id.toString(),
        isAdmin: user.isAdmin,
        authMethod: user.authMethod,
      },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.status(200).json({
      _id: user._id,
      username: user.username,
      email: user.email,
      profilePhoto: user.profilePhoto,
      googlePicture: user.googlePicture,
      isAdmin: user.isAdmin,
      authMethod: user.authMethod,
      isAccountVerified: user.isAccountVerified,
      token: token,
    });
  } catch (error) {
    res.status(500).json({
      message: "An error occurred while logging in",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
});
