import { Router } from "express";
import {
  createCategoryCtrl,
  getAllCategoryCtrl,
  deleteCategoryCtrl,
  getCategoryCountCtrl,
} from "../controllers/categoriesController";
import validateObjectId from "../middlewares/validateObjectId";
import { verifyTokenAndAdmin } from "../middlewares/verifyToken";

const router = Router();

// /api/categories
router.route("/").post(verifyTokenAndAdmin, createCategoryCtrl).get(getAllCategoryCtrl);
router.route("/:id").delete(validateObjectId, verifyTokenAndAdmin, deleteCategoryCtrl);
router.route("/count").get(getCategoryCountCtrl);

export default router;
