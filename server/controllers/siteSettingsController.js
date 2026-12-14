const SiteSettings = require("../models/SiteSettings");

const DEFAULT_SETTINGS = {
  phone: "021 63 48 19",
  email: "contact@romepharm.dz",
  address: "Zone industrielle, Rouiba",
  hours: "Dim – Jeu : 08:00 – 17:00",
  supportHours: "Réponse sous 2 heures",
};

exports.get = async (req, res, next) => {
  try {
    let settings = await SiteSettings.findOne();
    if (!settings) {
      settings = await SiteSettings.create(DEFAULT_SETTINGS);
    }
    res.json(settings);
  } catch (error) {
    next(error);
  }
};

exports.update = async (req, res, next) => {
  try {
    let settings = await SiteSettings.findOne();
    if (!settings) {
      settings = await SiteSettings.create({ ...DEFAULT_SETTINGS, ...req.body });
    } else {
      Object.assign(settings, req.body);
      await settings.save();
    }
    res.json(settings);
  } catch (error) {
    next(error);
  }
};
