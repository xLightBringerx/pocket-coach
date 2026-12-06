const express = require("express");
const { updateProfile, updatePhoto, removePhoto, updateTheme } = require("../controllers/userController");
const { getBody, saveBody, deleteBody } = require("../controllers/bodyController");
const { protect, requireRole } = require("../middleware/auth");

const router = express.Router();

router.put("/me/profile", protect, requireRole("client"), updateProfile);

// Body and movement info (injuries, mobility and so on): clients only, and only their own
router.get("/me/body", protect, requireRole("client"), getBody);
router.put("/me/body", protect, requireRole("client"), saveBody);
router.delete("/me/body", protect, requireRole("client"), deleteBody);

// Any logged-in user (client or trainer) can set their own photo
router.put("/me/photo", protect, updatePhoto);
router.delete("/me/photo", protect, removePhoto);

// Any logged-in user can save their color theme
router.put("/me/theme", protect, updateTheme);

module.exports = router;