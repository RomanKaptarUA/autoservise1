// Збирає сайт для GitHub Pages: npm run build
// Pages не запускає server.js, тому кладемо готові сторінки в корінь проєкту.
// Файли index.html і privacy.html у корені руками не змінюйте, вони перезаписуються.
const fs = require("node:fs");
const path = require("node:path");
const renderPage = require("./render.js");

const PAGES_URL = "https://romankaptarua.github.io/autoservise1";

for (const fileName of ["index.html", "privacy.html"]) {
  const html = renderPage(fileName, PAGES_URL)
    // Стилі, скрипти й картинки лежать у папці public
    .replace(/(src|href)="(images\/|style\.css|config\.js|script\.js)/g, '$1="public/$2')
    // За цією позначкою script.js розуміє, що сервера немає
    .replace("<html ", '<html data-no-server ')
    .replace("<!DOCTYPE html>", "<!DOCTYPE html>\n<!-- Зібрано командою npm run build. Змінюйте файли в папці public -->");
  fs.writeFileSync(path.join(__dirname, fileName), html);
}
console.log("Готово: index.html і privacy.html для GitHub Pages");
