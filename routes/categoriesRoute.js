const router = require("express").Router();
const {
  createCategoryCtrl,
  getAllCategoryCtrl,
  deleteCategoryCtrl,
  getCategoryCountCtrl,
} = require("../controllers/categoriesController");
const validateObjectId = require("../middlewares/validateObjectId");
const { verifyTokenAndAdmin } = require("../middlewares/verifyToken");
// /api/categories
router
  .route("/")
  .post(verifyTokenAndAdmin, createCategoryCtrl)
  .get(getAllCategoryCtrl);

router
  .route("/:id")
  .delete(validateObjectId, verifyTokenAndAdmin, deleteCategoryCtrl);

router.route("/count").get(getCategoryCountCtrl);

module.exports = router;
