const Client = require("../models/Client");
const { escapeRegExp, badRequest } = require("../utils/validation");

const sanitizeClientInput = (body) => {
  const out = {};
  const fields = ["clientId", "name", "zone", "phone", "lastOrder"];

  for (const f of fields) {
    if (body[f] === undefined) continue;
    out[f] = String(body[f]).trim();
  }
  if (body.encours !== undefined) {
    const encours = Number(body.encours);
    if (Number.isFinite(encours) && encours >= 0) out.encours = encours;
  }
  if (body.status !== undefined && ["Actif", "Suspendu", "En attente"].includes(body.status)) {
    out.status = body.status;
  }
  return out;
};

exports.getAll = async (req, res, next) => {
  try {
    const { search } = req.query;
    const filter = {};

    if (search) {
      const regex = new RegExp(escapeRegExp(search), "i");
      filter.$or = [
        { name: regex },
        { zone: regex },
        { clientId: regex },
      ];
    }

    const clients = await Client.find(filter).sort({ createdAt: 1 });
    res.json(clients);
  } catch (error) {
    next(error);
  }
};

exports.getById = async (req, res, next) => {
  try {
    const client = await Client.findById(req.params.id);
    if (!client) {
      return res.status(404).json({ message: "Client introuvable." });
    }
    res.json(client);
  } catch (error) {
    next(error);
  }
};

exports.create = async (req, res, next) => {
  try {
    const data = sanitizeClientInput(req.body);

    if (!data.clientId || !data.name || !data.zone || !data.phone) {
      return badRequest(res, "clientId, name, zone et phone requis.");
    }

    const client = await Client.create({
      clientId: data.clientId,
      name: data.name,
      zone: data.zone,
      phone: data.phone,
      encours: data.encours || 0,
      status: data.status || "Actif",
    });

    res.status(201).json(client);
  } catch (error) {
    next(error);
  }
};

exports.update = async (req, res, next) => {
  try {
    const data = sanitizeClientInput(req.body);
    const client = await Client.findByIdAndUpdate(req.params.id, data, {
      new: true,
      runValidators: true,
    });
    if (!client) {
      return res.status(404).json({ message: "Client introuvable." });
    }
    res.json(client);
  } catch (error) {
    next(error);
  }
};

exports.remove = async (req, res, next) => {
  try {
    const client = await Client.findByIdAndDelete(req.params.id);
    if (!client) {
      return res.status(404).json({ message: "Client introuvable." });
    }
    res.json({ message: "Client supprimé." });
  } catch (error) {
    next(error);
  }
};
