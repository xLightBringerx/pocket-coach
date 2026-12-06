const mongoose = require("mongoose");

// The client's "Body and movement" info: injuries, mobility, situations and preferences.
// It's health info, so it lives apart from the User (never sent with the user, never shown
// to trainers) and "data" is encrypted. See services/bodyService.js.
const bodyProfileSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    data: { type: String, required: true }, // encrypted JSON
    consentAt: { type: Date, required: true }, // when the client agreed to us storing it
  },
  { timestamps: true }
);

module.exports = mongoose.model("BodyProfile", bodyProfileSchema);