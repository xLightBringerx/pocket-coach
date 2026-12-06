const bodyService = require("../services/bodyService");

// Health info: tell browsers and proxies not to keep a copy
function noStore(res) {
  res.set("Cache-Control", "no-store");
}

async function getBody(req, res, next) {
  try {
    noStore(res);
    res.json({ bodyProfile: await bodyService.getMyBody(req.user._id) });
  } catch (error) {
    next(error);
  }
}

async function saveBody(req, res, next) {
  try {
    noStore(res);
    res.json({ bodyProfile: await bodyService.saveMyBody(req.user._id, req.body) });
  } catch (error) {
    next(error);
  }
}

async function deleteBody(req, res, next) {
  try {
    await bodyService.deleteMyBody(req.user._id);
    res.json({ bodyProfile: null });
  } catch (error) {
    next(error);
  }
}

module.exports = { getBody, saveBody, deleteBody };