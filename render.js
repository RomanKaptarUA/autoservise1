// Підставляє дані з config.js замість {{НАЗВ}} у HTML-файлі.
// Завдяки цьому назву й опис бачать пошуковики та месенджери.
const fs = require("node:fs");
const path = require("node:path");
const CONFIG = require("./public/config.js");

// Робить текст безпечним для вставки в HTML
function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

// defaultUrl = адреса сайту, якщо в config.js поле siteUrl порожнє
module.exports = function renderPage(fileName, defaultUrl) {
  const values = {
    NAME: CONFIG.name || "Автосервіс",
    TITLE: `${CONFIG.name || "Автосервіс"}, ${CONFIG.address}`,
    DESCRIPTION: CONFIG.description,
    PHONE: CONFIG.phone,
    PHONE_LINK: CONFIG.phone.replace(/[^\d+]/g, ""),
    ADDRESS: CONFIG.address,
    SITE_URL: (CONFIG.siteUrl || defaultUrl).replace(/\/$/, ""),
    ROBOTS: CONFIG.hideFromGoogle ? "noindex, nofollow" : "index, follow",
    COLORS: Object.entries(CONFIG.colors)
      .map(([name, color]) => `--${name}: ${color}`)
      .join("; "),
  };
  const html = fs.readFileSync(path.join(__dirname, "public", fileName), "utf8");
  return html
    // У файлах пишемо data-colors, бо style із дужками редактор вважає помилкою
    .replace("data-colors=", "style=")
    .replace(/{{(\w+)}}/g, (match, key) => escapeHtml(values[key] ?? ""));
};
