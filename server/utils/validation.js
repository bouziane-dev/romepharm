const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const escapeRegExp = (value) =>
  String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const badRequest = (res, message) => res.status(400).json({ message });

const validateName = (value) => {
  const name = String(value || "").trim();
  if (!name) return "Le nom d'utilisateur est requis.";
  if (name.length < 2) return "Le nom d'utilisateur doit contenir au moins 2 caractÃ¨res.";
  if (name.length > 50) return "Le nom d'utilisateur est trop long (50 caractÃ¨res maximum).";
  return null;
};

const validatePassword = (value) => {
  const password = String(value || "");
  if (!password) return "Le mot de passe est requis.";
  if (password.length < 8) return "Le mot de passe doit contenir au moins 8 caractères.";
  if (password.length > 72) return "Le mot de passe est trop long (72 caractÃ¨res maximum).";
  return null;
};

const validateEmail = (value) => {
  if (value === undefined || value === null || value === "") return null;
  const email = String(value).trim();
  if (email.length > 200) return "L'adresse email est trop longue.";
  if (!emailPattern.test(email)) return "L'adresse email est invalide.";
  return null;
};

module.exports = { escapeRegExp, badRequest, validateName, validatePassword, validateEmail };
