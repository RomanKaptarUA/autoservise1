// Сервер: віддає сайт і надсилає заявки в Telegram
const fs = require("node:fs");
const path = require("node:path");
const express = require("express");
const CONFIG = require("./public/config.js");

const PORT = process.env.PORT || 3000;
const BOT_TOKEN = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
const CHAT_ID = (process.env.TELEGRAM_CHAT_ID || "").trim();
const TELEGRAM_READY = Boolean(BOT_TOKEN && CHAT_ID);

const PUBLIC_DIR = path.join(__dirname, "public");
const DAY_KEYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

const app = express();
app.disable("x-powered-by");

// Render стоїть за проксі, тому справжню IP клієнта беремо із заголовка.
// Довіряємо лише внутрішнім адресам і мережі Cloudflare, через яку працює Render.
// Список Cloudflare: https://www.cloudflare.com/ips/
app.set("trust proxy", [
  "loopback", "linklocal", "uniquelocal",
  "173.245.48.0/20", "103.21.244.0/22", "103.22.200.0/22", "103.31.4.0/22",
  "141.101.64.0/18", "108.162.192.0/18", "190.93.240.0/20", "188.114.96.0/20",
  "197.234.240.0/22", "198.41.128.0/17", "162.158.0.0/15", "104.16.0.0/13",
  "104.24.0.0/14", "172.64.0.0/13", "131.0.72.0/22",
  "2400:cb00::/32", "2606:4700::/32", "2803:f800::/32", "2405:b500::/32",
  "2405:8100::/32", "2a06:98c0::/29", "2c0f:f248::/32",
]);

app.use((req, res, next) => {
  res.set("X-Content-Type-Options", "nosniff");
  res.set("X-Frame-Options", "SAMEORIGIN");
  res.set("Referrer-Policy", "strict-origin-when-cross-origin");
  // Поки hideFromGoogle увімкнено, пошуковики не показують сайт
  if (CONFIG.hideFromGoogle) res.set("X-Robots-Tag", "noindex, nofollow");
  next();
});

// ---------- Сторінки ----------

// Робить текст безпечним для вставки в HTML
function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

// Підставляє дані з config.js замість {{НАЗВ}} у HTML-файлі.
// Завдяки цьому назву й опис бачать пошуковики та месенджери.
function sendPage(fileName) {
  return (req, res) => {
    const siteUrl = (CONFIG.siteUrl || `${req.protocol}://${req.get("host")}`).replace(/\/$/, "");
    const values = {
      NAME: CONFIG.name || "Автосервіс",
      TITLE: `${CONFIG.name || "Автосервіс"}, ${CONFIG.address}`,
      DESCRIPTION: CONFIG.description,
      PHONE: CONFIG.phone,
      PHONE_LINK: CONFIG.phone.replace(/[^\d+]/g, ""),
      ADDRESS: CONFIG.address,
      SITE_URL: siteUrl,
      ROBOTS: CONFIG.hideFromGoogle ? "noindex, nofollow" : "index, follow",
      COLORS: Object.entries(CONFIG.colors)
        .map(([name, color]) => `--${name}: ${color}`)
        .join("; "),
    };
    const html = fs.readFileSync(path.join(PUBLIC_DIR, fileName), "utf8");
    res.type("html").send(html.replace(/{{(\w+)}}/g, (match, key) => escapeHtml(values[key] ?? "")));
  };
}

app.get(["/", "/index.html"], sendPage("index.html"));
app.get("/privacy.html", sendPage("privacy.html"));
app.use(express.static(PUBLIC_DIR, { index: false }));

// ---------- Захист від частих заявок ----------

const LIMIT = 5;
const LIMIT_TIME = 10 * 60 * 1000; // 10 хвилин
const requestsByIp = new Map();

function tooManyRequests(ip) {
  const now = Date.now();
  // Забуваємо все, що старше 10 хвилин
  for (const [key, times] of requestsByIp) {
    const fresh = times.filter((time) => now - time < LIMIT_TIME);
    if (fresh.length) requestsByIp.set(key, fresh);
    else requestsByIp.delete(key);
  }
  const times = requestsByIp.get(ip) || [];
  if (times.length >= LIMIT) return true;
  requestsByIp.set(ip, [...times, now]);
  return false;
}

// ---------- Перевірка заявки ----------

// Прибирає зайві пробіли й переноси рядків
function cleanText(value) {
  return typeof value === "string" ? value.replace(/[\s\p{Cc}]+/gu, " ").trim() : "";
}

// Повертає номер у вигляді +380XXXXXXXXX або null, якщо номер неправильний
function cleanPhone(value) {
  const text = cleanText(value);
  if (!/^[\d\s()+-]+$/.test(text)) return null;
  const digits = text.replace(/\D/g, "");
  if (/^0\d{9}$/.test(digits)) return `+38${digits}`;
  if (/^380\d{9}$/.test(digits)) return `+${digits}`;
  // Номер іншої країни
  if (text.startsWith("+") && !digits.startsWith("380") && /^\d{10,15}$/.test(digits)) return `+${digits}`;
  return null;
}

// Поточні дата й час у часовому поясі СТО (сервер може стояти в іншій країні)
function nowAtShop() {
  const text = new Date().toLocaleString("sv-SE", { timeZone: CONFIG.timeZone });
  return { date: text.slice(0, 10), time: text.slice(11, 16) };
}

// "2026-12-28" + 3 дні = "2026-12-31"
function addDays(date, days) {
  const result = new Date(`${date}T12:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

function toMinutes(time) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

// Усі варіанти часу для дати. Порожній список = вихідний або час уже минув
function getSlots(date) {
  const now = nowAtShop();
  const dayKey = DAY_KEYS[new Date(`${date}T12:00:00Z`).getUTCDay()];
  const hours = CONFIG.schedule[dayKey];
  if (!hours || CONFIG.daysOff.includes(date)) return [];

  const slots = [];
  const lastStart = toMinutes(hours.close) - CONFIG.slotMinutes;
  for (let start = toMinutes(hours.open); start <= lastStart; start += CONFIG.slotMinutes) {
    const time = `${String(Math.floor(start / 60)).padStart(2, "0")}:${String(start % 60).padStart(2, "0")}`;
    if (date > now.date || time > now.time) slots.push(time);
  }
  return slots;
}

// Повертає { booking } або { field, error }
function checkBooking(body) {
  const fail = (field, error) => ({ field, error });

  // Приймаємо лише послуги, які є в config.js
  const ids = Array.isArray(body.services) ? [...new Set(body.services)] : [];
  if (ids.length === 0) return fail("services", "Оберіть хоча б одну послугу");
  const services = ids.map((id) => CONFIG.services.find((service) => service.id === id));
  if (services.includes(undefined)) return fail("services", "Такої послуги немає. Оновіть сторінку");

  const brand = cleanText(body.brand);
  if (!brand || brand.length > 40) return fail("brand", "Вкажіть марку авто");

  const model = cleanText(body.model);
  if (!model || model.length > 40) return fail("model", "Вкажіть модель авто");

  const today = nowAtShop().date;
  const maxYear = Number(today.slice(0, 4)) + 1;
  const year = Number(cleanText(String(body.year ?? "")));
  if (!Number.isInteger(year) || year < 1950 || year > maxYear) {
    return fail("year", `Вкажіть рік від 1950 до ${maxYear}`);
  }

  const problem = cleanText(body.problem);
  if (problem.length < 3) return fail("problem", "Коротко опишіть проблему або мету візиту");
  if (problem.length > 500) return fail("problem", "Опис має бути до 500 символів");

  const plate = cleanText(body.plate).toUpperCase();
  if (plate.length > 12) return fail("plate", "Держномер задовгий");

  const date = cleanText(body.date);
  const isRealDate =
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    !Number.isNaN(Date.parse(date)) &&
    new Date(date).toISOString().startsWith(date);
  if (!isRealDate) return fail("date", "Оберіть дату");
  if (date < today) return fail("date", "Ця дата вже минула");
  if (date > addDays(today, CONFIG.bookingDays - 1)) return fail("date", "Запис на цю дату ще не відкрито");

  const slots = getSlots(date);
  if (slots.length === 0) return fail("date", "У цей день запису немає. Оберіть інший");
  const time = cleanText(body.time);
  if (!slots.includes(time)) return fail("time", "Оберіть час у межах графіка");

  const name = cleanText(body.name);
  if (name.length < 2 || name.length > 60) return fail("name", "Вкажіть ваше ім'я");

  const phone = cleanPhone(body.phone);
  if (!phone) return fail("phone", "Перевірте номер. Приклад: +380 XX XXX XX XX");

  if (body.consent !== true) return fail("consent", "Потрібна згода на обробку даних");

  return { booking: { services, brand, model, year, problem, plate, date, time, name, phone } };
}

// ---------- Текст заявки ----------

// Готує рядки заявки: їх бачить і майстер у Telegram, і клієнт на сайті
function describeBooking(booking) {
  const day = new Date(`${booking.date}T12:00:00Z`).toLocaleDateString("uk-UA", {
    weekday: "long", day: "numeric", month: "long", timeZone: "UTC",
  });
  const car = `${booking.brand} ${booking.model}, ${booking.year}`;

  return [
    { icon: "🔧", label: "Послуги", value: booking.services.map((service) => service.name).join("; ") },
    { icon: "🚙", label: "Авто", value: booking.plate ? `${car}, ${booking.plate}` : car },
    { icon: "📝", label: "Проблема", value: booking.problem },
    { icon: "📅", label: "Дата й час", value: `${day}, ${booking.time}` },
    { icon: "👤", label: "Ім'я", value: booking.name },
    { icon: "📞", label: "Телефон", value: booking.phone },
  ];
}

function makeMessage(rows) {
  const lines = rows.map((row) => `${row.icon} ${row.label}: ${row.value}`);
  return ["🚗 Новий запис на СТО", "", ...lines].join("\n");
}

// Повертає true лише тоді, коли Telegram підтвердив отримання
async function sendToTelegram(text) {
  try {
    const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: CHAT_ID, text }),
      signal: AbortSignal.timeout(10000),
    });
    const data = await response.json();
    if (data.ok === true) return true;
    console.error("Telegram не прийняв заявку:", data.error_code, data.description);
  } catch (error) {
    // Пишемо лише тип помилки: без токена й даних клієнта
    console.error("Немає зв'язку з Telegram:", error.name);
  }
  return false;
}

// ---------- Прийом заявки ----------

app.post("/api/booking", express.json({ limit: "10kb" }), async (req, res) => {
  const body = req.body && typeof req.body === "object" ? req.body : {};

  // Приховане поле: людина його не бачить, а спам-бот заповнює
  if (body.website2) {
    return res.status(400).json({ ok: false, error: `Не вдалося надіслати. Подзвоніть нам: ${CONFIG.phone}` });
  }

  const { booking, field, error } = checkBooking(body);
  if (!booking) return res.status(400).json({ ok: false, field, error });

  if (tooManyRequests(req.ip)) {
    return res.status(429).json({
      ok: false,
      error: `Забагато заявок поспіль. Спробуйте за 10 хвилин або подзвоніть: ${CONFIG.phone}`,
    });
  }

  const rows = describeBooking(booking);
  const summary = rows.map(({ label, value }) => ({ label, value }));
  const message = makeMessage(rows);

  // Telegram не підключено: нічого не надсилаємо й чесно кажемо про це
  if (!TELEGRAM_READY) return res.json({ ok: true, sent: false, summary, message });

  if (await sendToTelegram(message)) return res.json({ ok: true, sent: true, summary });
  res.status(502).json({
    ok: false,
    error: `Заявку не надіслано. Спробуйте ще раз або подзвоніть: ${CONFIG.phone}`,
  });
});

// ---------- Помилки ----------

app.use((req, res) => res.status(404).type("text").send("Сторінку не знайдено"));

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  const status = error.status || 500;
  if (status >= 500) console.error("Помилка сервера:", error.name);
  const text = status === 413 ? "Заявка завелика" : "Не вдалося обробити запит";
  res.status(status).json({ ok: false, error: text });
});

app.listen(PORT, () => {
  console.log(`Сайт працює: http://localhost:${PORT}`);
  console.log(
    TELEGRAM_READY
      ? "Telegram налаштовано, заявки надсилаються."
      : "УВАГА: токен або chat id не задані, заявки НЕ надсилаються."
  );
});
