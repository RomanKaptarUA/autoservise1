// Логіка сторінки. Усі дані беруться з config.js

// ---------- Помічники ----------

const $ = (selector) => document.querySelector(selector);

// Створює елемент. Текст вставляємо через textContent, це безпечно
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  use.setAttribute("href", `#i-${name}`);
  svg.append(use);
  return svg;
}

const findService = (id) => CONFIG.services.find((service) => service.id === id);
const servicesOf = (categoryId) => CONFIG.services.filter((service) => service.category === categoryId);

// ---------- Дати й графік ----------

const DAYS = [
  ["monday", "Пн", "Понеділок"], ["tuesday", "Вт", "Вівторок"], ["wednesday", "Ср", "Середа"],
  ["thursday", "Чт", "Четвер"], ["friday", "Пт", "П'ятниця"], ["saturday", "Сб", "Субота"], ["sunday", "Нд", "Неділя"],
];

// Дата й час у часовому поясі СТО
function nowAtShop() {
  let text;
  try {
    text = new Date().toLocaleString("sv-SE", { timeZone: CONFIG.timeZone });
  } catch {
    text = new Date().toLocaleString("sv-SE"); // старий браузер не знає цього поясу
  }
  return { date: text.slice(0, 10), time: text.slice(11, 16) };
}

function addDays(date, days) {
  const result = new Date(`${date}T12:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

// Рядок зі списку DAYS для дати
function dayOf(date) {
  return DAYS[(new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7];
}

function toMinutes(time) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

// Варіанти часу для дати. Такий самий розрахунок є на сервері
function getSlots(date) {
  const now = nowAtShop();
  const hours = CONFIG.schedule[dayOf(date)[0]];
  if (!hours || CONFIG.daysOff.includes(date)) return [];

  const slots = [];
  const lastStart = toMinutes(hours.close) - CONFIG.slotMinutes;
  for (let start = toMinutes(hours.open); start <= lastStart; start += CONFIG.slotMinutes) {
    const time = `${String(Math.floor(start / 60)).padStart(2, "0")}:${String(start % 60).padStart(2, "0")}`;
    if (date > now.date || time > now.time) slots.push(time);
  }
  return slots;
}

// Об'єднує однакові дні: "Пн–Пт 09:00–19:00"
function shortSchedule() {
  const groups = [];
  for (const [key, short] of DAYS) {
    const hours = CONFIG.schedule[key];
    const text = hours ? `${hours.open}–${hours.close}` : "вихідний";
    const last = groups.at(-1);
    if (last && last.text === text) last.to = short;
    else groups.push({ from: short, to: short, text });
  }
  // \u00a0 — нерозривний пробіл, щоб день і час не розходилися по рядках
  return groups.map((g) => `${g.from === g.to ? g.from : `${g.from}–${g.to}`}\u00a0${g.text}`);
}

// ---------- Обрані послуги ----------

const selected = new Set();

function toggleService(id, on) {
  if (on) selected.add(id);
  else selected.delete(id);
  showSelection();
}

// Показує обрані послуги на першому кроці форми
function showSelection() {
  const list = [...selected].map(findService);
  $("#form-services").replaceChildren(
    ...list.map((service) => {
      const row = el("li");
      const remove = el("button", "chosen__remove");
      remove.type = "button";
      remove.setAttribute("aria-label", `Прибрати: ${service.name}`);
      remove.append(icon("close"));
      remove.addEventListener("click", () => {
        toggleService(service.id, false);
        $("#service-select").focus();
      });
      row.append(el("p", "", service.name), remove);
      return row;
    })
  );
  $("#form-total").textContent = list.length ? "" : "Поки нічого не обрано.";
  if (list.length) setError("services", "");
}

// ---------- Прості блоки ----------

function textLink(text, url) {
  const link = el("a", "link", text);
  link.href = url;
  if (url.startsWith("http")) {
    link.target = "_blank";
    link.rel = "noopener";
  }
  return link;
}

function buildStaticBlocks() {
  $("#hours").append(...shortSchedule().map((line) => el("li", "", line)));

  if (CONFIG.reviews.length) {
    $("#reviews").hidden = false;
    $("#reviews-list").append(
      ...CONFIG.reviews.map((review) => {
        const quote = el("blockquote");
        const author = [review.name, review.source].filter(Boolean).join(", ");
        quote.append(el("p", "", review.text), el("footer", "", author));
        return quote;
      })
    );
  }

  $("#faq-list").append(
    ...CONFIG.faq.map((item) => {
      const details = el("details");
      const summary = el("summary");
      summary.append(el("span", "", item.question), icon("plus"));
      details.append(summary, el("p", "", item.answer));
      return details;
    })
  );

  $("#contact-links").append(
    textLink("Прокласти маршрут", CONFIG.mapUrl),
    ...CONFIG.messengers.map((item) => textLink(item.name, item.url))
  );
}

// ---------- Перший екран ----------

function setupHero() {
  // Швидкі посилання на картки послуг
  $("#hero-pills").append(
    ...CONFIG.categories.slice(0, 4).map((category) => {
      const pill = el("a", "pill", category.name);
      pill.href = `#cat-${category.id}`;
      return pill;
    })
  );

  // Роботи рівномірно розкладаємо між марками авто
  const works = CONFIG.tickerWorks;
  const total = Math.max(CONFIG.brands.length, works.length);
  const ticker = [];
  for (let i = 0; i < total; i++) {
    if (CONFIG.brands[i]) ticker.push(["", CONFIG.brands[i]]);
    // Скільки робіт уже мало пройти до цього місця
    const from = Math.floor((i * works.length) / total);
    const to = Math.floor(((i + 1) * works.length) / total);
    ticker.push(...works.slice(from, to).map((work) => ["brands__work", work]));
  }
  // Два однакові набори, щоб рядок біг без розриву
  $("#brands").append(...[...ticker, ...ticker].map(([className, text]) => el("span", className, text)));
}

// ---------- Послуги ----------

// Картки з послугами
function showServices() {
  $("#services-list").append(
    ...CONFIG.categories.map((category) => {
      const card = el("article", "card glow tilt");
      card.id = `cat-${category.id}`;
      const list = el("ul", "card__list");
      list.append(...servicesOf(category.id).map((service) => el("li", "", service.name)));
      card.append(el("h3", "", category.name), list);
      return card;
    })
  );
}

// ---------- Форма запису ----------

const OTHER_BRAND = "Інша марка";
const form = $("#form");
let currentStep = 1;

// На якому кроці яке поле
const STEP_FIELDS = {
  1: ["services"],
  2: ["brand", "brandOther", "model", "year", "problem", "plate"],
  3: ["date", "time", "name", "phone", "consent"],
};

const checkedValue = (name) => form.querySelector(`input[name="${name}"]:checked`)?.value || "";

function setError(field, message) {
  $(`#error-${field}`).textContent = message;
  const input = form.querySelector(`#${field}`);
  if (input) input.setAttribute("aria-invalid", Boolean(message));
}

function focusField(field) {
  const target =
    field === "services" ? $("#service-select")
    : field === "date" || field === "time" ? form.querySelector(`input[name="${field}"]:not(:disabled)`) || $("#days input:not(:disabled)")
    : $(`#${field}`);
  target?.focus();
}

function showProblemCount() {
  $("#problem-count").textContent = `${$("#problem").value.length} з 500 символів`;
}

// Повертає текст помилки або порожній рядок
function checkField(field) {
  const value = form.querySelector(`#${field}`)?.value.trim() ?? "";
  const maxYear = Number(nowAtShop().date.slice(0, 4)) + 1;

  switch (field) {
    case "services":
      return selected.size ? "" : "Оберіть хоча б одну послугу";
    case "brand":
      return value ? "" : "Оберіть марку авто";
    case "brandOther":
      return $("#brand").value !== OTHER_BRAND || value ? "" : "Напишіть марку авто";
    case "model":
      return value ? "" : "Вкажіть модель";
    case "year":
      return /^\d{4}$/.test(value) && value >= 1950 && value <= maxYear ? "" : `Вкажіть рік від 1950 до ${maxYear}`;
    case "problem":
      return value.length >= 3 ? "" : "Коротко опишіть проблему або мету візиту";
    case "date":
      return checkedValue("date") ? "" : "Оберіть дату";
    case "time":
      return checkedValue("time") ? "" : "Оберіть бажаний час";
    case "name":
      return value.length >= 2 ? "" : "Вкажіть ваше ім'я";
    case "phone": {
      const digits = value.replace(/\D/g, "");
      const isUkrainian = /^(38)?0\d{9}$/.test(digits);
      const isForeign = value.startsWith("+") && !digits.startsWith("380") && /^\d{10,15}$/.test(digits);
      return /^[\d\s()+-]+$/.test(value) && (isUkrainian || isForeign) ? "" : "Перевірте номер. Приклад: +380 XX XXX XX XX";
    }
    case "consent":
      return $("#consent").checked ? "" : "Без згоди ми не зможемо прийняти заявку";
    default:
      return "";
  }
}

// Перевіряє весь крок і ставить фокус на першу помилку
function checkStep(step) {
  const wrong = STEP_FIELDS[step].filter((field) => {
    const message = checkField(field);
    setError(field, message);
    return message;
  });
  if (wrong.length) focusField(wrong[0]);
  return wrong.length === 0;
}

function showStep(step) {
  currentStep = step;
  document.querySelectorAll("[data-step]").forEach((node) => {
    node.hidden = Number(node.dataset.step) !== step;
  });
  [...$("#stepper").children].forEach((item, index) => {
    if (index + 1 === step) item.setAttribute("aria-current", "step");
    else item.removeAttribute("aria-current");
    item.classList.toggle("done", index + 1 < step);
  });
  $("#back").hidden = step === 1;
  $("#next").textContent = step === 3 ? "Надіслати заявку" : "Далі";
  $("#form-error").textContent = "";
  if (step === 3) showDays();
}

// Переводить фокус на заголовок кроку, щоб його прочитав екранний диктор
function focusStep() {
  $("#booking").scrollTop = 0;
  $(`[data-step="${currentStep}"] h3`).focus({ preventScroll: true });
}

// ---------- Вікно запису ----------

function openBooking() {
  showStep(currentStep); // оновлює вільні дати
  $("#booking").showModal();
  focusStep();
}

function setupBookingWindow() {
  const dialog = $("#booking");
  document.querySelectorAll("[data-book]").forEach((button) => {
    button.addEventListener("click", () => openBooking());
  });
  $("#booking-close").addEventListener("click", () => dialog.close());
  $("#result-close").addEventListener("click", () => dialog.close());
  // Клік повз вікно теж закриває його. Введені дані не зникають
  dialog.addEventListener("mousedown", (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => {
    if (!$("#result").hidden) startNewBooking();
  });
}

function radioChip(name, value, lines) {
  const label = el("label", "chip");
  const input = el("input");
  input.type = "radio";
  input.name = name;
  input.value = value;
  label.append(input, ...lines.map((line) => el("span", "", line)));
  return label;
}

// Дні для запису. Вихідні видно, але обрати їх не можна
function showDays() {
  const chosen = checkedValue("date");
  const today = nowAtShop().date;
  const chips = [];
  for (let i = 0; i < CONFIG.bookingDays; i++) {
    const date = addDays(today, i);
    const dayNumber = new Date(`${date}T12:00:00Z`).toLocaleDateString("uk-UA", { day: "numeric", month: "short", timeZone: "UTC" });
    const chip = radioChip("date", date, [i === 0 ? "Сьогодні" : dayOf(date)[1], dayNumber]);
    const input = chip.querySelector("input");
    if (getSlots(date).length === 0) {
      input.disabled = true;
      chip.append(el("span", "visually-hidden", "запису немає"));
    }
    input.checked = date === chosen && !input.disabled;
    chips.push(chip);
  }
  $("#days").replaceChildren(...chips);
  showSlots();
}

function showSlots() {
  const date = checkedValue("date");
  const chosen = checkedValue("time");
  const slots = date ? getSlots(date) : [];
  $("#slots-hint").hidden = Boolean(date);
  $("#slots").replaceChildren(
    ...slots.map((time) => {
      const chip = radioChip("time", time, [time]);
      chip.querySelector("input").checked = time === chosen;
      return chip;
    })
  );
}

async function sendBooking() {
  // GitHub Pages: сервера немає, заявку прийняти нікому
  if ("noServer" in document.documentElement.dataset) {
    $("#form-error").textContent = `На цій версії сайту онлайн-запис не працює, заявку не надіслано. Подзвоніть: ${CONFIG.phone}`;
    return;
  }

  const button = $("#next");
  const brand = $("#brand").value;
  const booking = {
    services: [...selected],
    brand: brand === OTHER_BRAND ? $("#brandOther").value : brand,
    model: $("#model").value,
    year: $("#year").value,
    plate: $("#plate").value,
    problem: $("#problem").value,
    date: checkedValue("date"),
    time: checkedValue("time"),
    name: $("#name").value,
    phone: $("#phone").value,
    consent: $("#consent").checked,
    website2: $("#website2").value,
  };

  button.disabled = true;
  $("#back").disabled = true;
  button.textContent = "Надсилаємо…";
  $("#form-error").textContent = "";

  try {
    const response = await fetch("/api/booking", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(booking),
    });
    const answer = await response.json();
    if (answer.ok) {
      showResult(answer);
    } else {
      showServerError(answer);
    }
  } catch {
    $("#form-error").textContent = `Немає зв'язку із сервером. Спробуйте ще раз або подзвоніть: ${CONFIG.phone}`;
  } finally {
    button.disabled = false;
    $("#back").disabled = false;
    button.textContent = currentStep === 3 ? "Надіслати заявку" : "Далі";
  }
}

// Якщо сервер назвав поле, відкриваємо крок із цим полем
function showServerError({ field, error }) {
  const step = [1, 2, 3].find((number) => STEP_FIELDS[number].includes(field));
  if (!step) {
    $("#form-error").textContent = error || "Не вдалося надіслати заявку.";
    return;
  }
  if (step !== currentStep || step === 3) showStep(step);
  setError(field, error);
  focusField(field);
}

function showResult({ sent, summary, message }) {
  $("#result-title").textContent = sent ? "Заявку надіслано" : "Так заявка виглядає в Telegram майстра";
  $("#result-text").textContent = sent
    ? "Майстер підтвердить час дзвінком."
    : `Онлайн-відправку ще не підключено, тому заявку не надіслано. Щоб записатися, подзвоніть: ${CONFIG.phone}`;
  $("#telegram-message").hidden = sent;
  $("#telegram-message").textContent = message || "";

  const rows = summary.map(({ label, value }) => {
    const row = el("div");
    row.append(el("dt", "", label), el("dd", "", value));
    return row;
  });
  $("#summary").replaceChildren(...rows);

  form.hidden = true;
  $("#result").hidden = false;
  selected.clear();
  showSelection();
  $("#booking").scrollTop = 0;
  $("#result-title").focus({ preventScroll: true });
}

function startNewBooking() {
  form.reset();
  $("#days").replaceChildren();
  $("#slots").replaceChildren();
  $("#brand-other-field").hidden = true;
  Object.values(STEP_FIELDS).flat().forEach((field) => setError(field, ""));
  showProblemCount();
  $("#result").hidden = true;
  form.hidden = false;
  showStep(1);
}

function setupForm() {
  // Список послуг, розбитий на категорії
  $("#service-select").append(
    new Option("Оберіть зі списку", ""),
    ...CONFIG.categories.map((category) => {
      const group = el("optgroup");
      group.label = category.name;
      group.append(...servicesOf(category.id).map((service) => new Option(service.name, service.id)));
      return group;
    })
  );
  $("#service-add").addEventListener("click", () => {
    const select = $("#service-select");
    if (!select.value) {
      setError("services", "Оберіть послугу зі списку, потім натисніть «Додати»");
      return;
    }
    toggleService(select.value, true);
    select.value = "";
  });

  $("#brand").append(new Option("Оберіть марку", ""), ...[...CONFIG.brands, OTHER_BRAND].map((name) => new Option(name)));
  $("#brand").addEventListener("change", () => {
    $("#brand-other-field").hidden = $("#brand").value !== OTHER_BRAND;
  });
  $("#problem").addEventListener("input", showProblemCount);

  // Помилка зникає, щойно поле виправили
  form.addEventListener("input", (event) => {
    const field = event.target.name;
    if (field && $(`#error-${field}`)?.textContent && !checkField(field)) setError(field, "");
    if (field === "date") showSlots();
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if ($("#next").disabled) return;
    // Поки сторінка була відкрита, обраний час міг минути
    if (currentStep === 3) showDays();
    if (!checkStep(currentStep)) return;
    if (currentStep === 3) {
      sendBooking();
    } else {
      showStep(currentStep + 1);
      focusStep();
    }
  });
  $("#back").addEventListener("click", () => {
    showStep(currentStep - 1);
    focusStep();
  });
}

// ---------- Кнопки внизу на телефоні ----------

// Поки видно кнопки першого екрана, такі самі внизу не потрібні
function setupMobileBar() {
  const observer = new IntersectionObserver((entries) => {
    const entry = entries.at(-1); // найсвіжіший стан
    $("#mobile-bar").classList.toggle("mobile-bar--hidden", entry.isIntersecting);
    document.body.classList.toggle("past-hero", !entry.isIntersecting);
  });
  observer.observe($("#hero"));
}

// ---------- Анімації ----------

const calmMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const hasMouse = matchMedia("(hover: hover) and (pointer: fine)").matches;

// Блоки плавно з'являються, коли до них догортали
function setupReveal() {
  if (calmMotion) return;
  const observer = new IntersectionObserver(
    (entries) => {
      entries.filter((entry) => entry.isIntersecting).forEach(({ target }, index) => {
        target.style.setProperty("--i", index);
        target.classList.add("reveal--in");
        observer.unobserve(target);
      });
    },
    { rootMargin: "0px 0px -8% 0px" }
  );
  document.querySelectorAll(".block h2, .card, .faq details, .contacts").forEach((node) => {
    node.classList.add("reveal");
    observer.observe(node);
  });
}

// Картки нахиляються й підсвічуються
function setupPointer() {
  if (!hasMouse) return;
  let active = null;
  document.addEventListener("pointermove", (event) => {
    const card = event.target.closest?.(".glow") || null;
    if (active && active !== card) {
      active.style.removeProperty("--rx");
      active.style.removeProperty("--ry");
    }
    active = card;
    if (!card) return;
    const box = card.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    card.style.setProperty("--mx", `${x}px`);
    card.style.setProperty("--my", `${y}px`);
    if (calmMotion || !card.classList.contains("tilt")) return;
    card.style.setProperty("--rx", `${((0.5 - y / box.height) * 7).toFixed(2)}deg`);
    card.style.setProperty("--ry", `${((x / box.width - 0.5) * 7).toFixed(2)}deg`);
  });
}

// ---------- Запуск ----------

buildStaticBlocks();
setupHero();
showServices();
showSelection();
setupForm();
setupBookingWindow();
setupMobileBar();
setupReveal();
setupPointer();
