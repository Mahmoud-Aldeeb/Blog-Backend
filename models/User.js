const mongoose = require("mongoose");
const Joi = require("joi");
const jwt = require("jsonwebtoken");
const passwordComplexity = require("joi-password-complexity");

const UserSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      trim: true,
      minlenght: 2,
      maxlenght: 100,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      minlenght: 5,
      maxlenght: 100,
      unique: true,
    },
    password: {
      type: String,
      // required: true,
      trim: true,
      minlenght: 8,
    },
    profilePhoto: {
      type: Object,
      default: {
        url: "https://media.istockphoto.com/id/512830984/photo/icon-man-on-a-white-background-3d-render.jpg?s=612x612&w=is&k=20&c=Gt5zB5VkyrCjJ-G-yBwa-O2mFgDHuUykth9FGnPlv4w=",
        publicId: null,
      },
    },
    bio: {
      type: String,
    },
    isAdmin: {
      type: Boolean,
      default: false,
    },

    isAccountVerified: {
      type: Boolean,
      default: false,
    },
    googleId: {
      type: String,
      unique: true,
      sparse: true,
    },
    googleEmail: String,
    googleName: String,
    googlePicture: String,
    authMethod: {
      type: String,
      enum: ["local", "google", "both"],
      default: "local",
    },
    lastLogin: {
      type: Date,
    },
    // Accounts this user follows. Followers are the reverse lookup, so the
    // two sides can never disagree.
    following: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

UserSchema.virtual("fullName").get(function () {
  return this.googleName || this.username;
});

// Populate Posts That Belongs To This User when he/she Get his/her Profile

UserSchema.virtual("posts", {
  ref: "Post",
  foreignField: "user",
  localField: "_id",
});

// Generate Auth Token
UserSchema.methods.generateAuthToken = function () {
  const token = jwt.sign(
    { _id: this._id, isAdmin: this.isAdmin, authMethod: this.authMethod },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
  return token;
};

// Custom validation لحقل password
// UserSchema.pre("validate", function (next) {
//   if (this.authMethod === "local" && !this.password) {
//     this.invalidate("password", "Password is required for local registration");
//   }

//   next();
// });

const User = mongoose.model("User", UserSchema);

function validationRegisterUser(obj) {
  const schema = Joi.object({
    username: Joi.string().trim().min(2).max(100).required(),
    email: Joi.string().trim().min(5).max(100).required().email(),
    password: passwordComplexity().required(),
  });
  return schema.validate(obj);
}

function validationLoginUser(obj) {
  const schema = Joi.object({
    email: Joi.string().trim().min(5).max(100).required().email(),
    password: Joi.string().min(8).required(),
  });
  return schema.validate(obj);
}

function validationUpdateUser(obj) {
  const schema = Joi.object({
    username: Joi.string().trim().min(2).max(100).required(),
    password: passwordComplexity(),
    bio: Joi.string(),
  });
  return schema.validate(obj);
}

// Validate Email
function validateEmail(obj) {
  const schema = Joi.object({
    email: Joi.string().trim().min(5).max(100).required().email(),
  });
  return schema.validate(obj);
}

// Validate New Password
function validateNewPassword(obj) {
  const schema = Joi.object({
    password: passwordComplexity().required(),
  });
  return schema.validate(obj);
}

function validationGoogleAuth(obj) {
  const schema = Joi.object({
    googleToken: Joi.string().required().min(100),
  });
  return schema.validate(obj);
}

module.exports = {
  User,
  validationRegisterUser,
  validationLoginUser,
  validationUpdateUser,
  validateEmail,
  validateNewPassword,
  validationGoogleAuth,
};
