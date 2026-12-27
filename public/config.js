// ============================================================
//  НАЛАШТУВАННЯ САЙТУ
//  Щоб переробити сайт під інше СТО, змініть цей файл і картинки.
//  Після змін перезапустіть сервер: Ctrl+C, потім npm run dev
//
//  УВАГА: цей файл бачать усі відвідувачі.
//  Токен Telegram сюди не вписуйте, для нього є файл .env
// ============================================================

const CONFIG = {
  // true = сайт прихований від Google. Перед справжнім запуском поставте false
  hideFromGoogle: true,

  // ---------- Про автосервіс ----------
  // Назва для вкладки браузера й політики конфіденційності. Може бути порожньою
  name: "",

  // Великий текст на першому екрані. Його ж бачать Google і месенджери
  description:
    "Діагностика, ТО, ходова, гальма, двигун, електрика, шиномонтаж і кондиціонер.",

  // ---------- Контакти ----------
  phone: "+380 00 000 00 00",
  address: "вул. Автомобільна, 12",

  // Посилання "Прокласти маршрут".
  // Знайдіть СТО в Google Картах, натисніть "Маршрути" і скопіюйте адресу сторінки.
  mapUrl: "https://www.google.com/maps",

  // Месенджери. Зайвий рядок можна видалити.
  // Telegram: https://t.me/ваш_нік
  // Viber:    viber://chat?number=%2B380XXXXXXXXX
  messengers: [
    { name: "Telegram", url: "https://t.me/" },
    { name: "Viber", url: "https://www.viber.com/" },
  ],

  // Адреса готового сайту, наприклад "https://moe-sto.com.ua".
  // Можна лишити порожньою, тоді сервер визначить її сам.
  siteUrl: "",

  // ---------- Графік ----------
  // null = вихідний
  schedule: {
    monday: { open: "09:00", close: "19:00" },
    tuesday: { open: "09:00", close: "19:00" },
    wednesday: { open: "09:00", close: "19:00" },
    thursday: { open: "09:00", close: "19:00" },
    friday: { open: "09:00", close: "19:00" },
    saturday: { open: "10:00", close: "16:00" },
    sunday: null,
  },

  // Додаткові вихідні та свята у форматі "РРРР-ММ-ДД"
  daysOff: ["2027-01-01"],

  // На скільки днів наперед можна записатися
  bookingDays: 14,

  // Крок між варіантами часу у хвилинах
  slotMinutes: 60,

  timeZone: "Europe/Kyiv",

  // ---------- Кольори ----------
  colors: {
    background: "#171213", // тло всієї сторінки
    text: "#f7f2f1", // текст
    accent: "#93213f", // бургунді: кнопки й позначки
    "accent-light": "#e8b4bd", // світлий відтінок: посилання, лінії, телефон
  },

  // ---------- Послуги ----------
  categories: [
    { id: "diagnostics", name: "Діагностика" },
    { id: "maintenance", name: "ТО й заміна масла" },
    { id: "suspension", name: "Ходова" },
    { id: "brakes", name: "Гальма" },
    { id: "engine", name: "Двигун" },
    { id: "electrics", name: "Електрика" },
    { id: "tires", name: "Шиномонтаж" },
    { id: "climate", name: "Кондиціонер" },
  ],

  // id       = унікальне ім'я латиницею
  // category = id категорії зі списку вище
  services: [
    { id: "diag-computer", category: "diagnostics", name: "Комп'ютерна діагностика" },
    { id: "diag-suspension", category: "diagnostics", name: "Діагностика ходової" },
    { id: "diag-full", category: "diagnostics", name: "Повний огляд авто" },

    { id: "oil-change", category: "maintenance", name: "Заміна масла й фільтра" },
    { id: "filters", category: "maintenance", name: "Заміна повітряного й салонного фільтрів" },
    { id: "service-basic", category: "maintenance", name: "Планове ТО" },

    { id: "shock-absorbers", category: "suspension", name: "Заміна амортизаторів, вісь" },
    { id: "silent-blocks", category: "suspension", name: "Заміна сайлентблоків, важіль" },
    { id: "ball-joint", category: "suspension", name: "Заміна кульової опори" },

    { id: "brake-pads", category: "brakes", name: "Заміна гальмівних колодок, вісь" },
    { id: "brake-discs", category: "brakes", name: "Заміна гальмівних дисків, вісь" },
    { id: "brake-fluid", category: "brakes", name: "Заміна гальмівної рідини" },

    { id: "timing-belt", category: "engine", name: "Заміна ременя ГРМ" },
    { id: "spark-plugs", category: "engine", name: "Заміна свічок запалювання" },
    { id: "coolant", category: "engine", name: "Заміна антифризу" },

    { id: "battery-check", category: "electrics", name: "Перевірка акумулятора й генератора" },
    { id: "electrics-search", category: "electrics", name: "Пошук несправності електрики" },

    { id: "tires-change", category: "tires", name: "Сезонна заміна шин, 4 колеса" },
    { id: "tire-repair", category: "tires", name: "Ремонт проколу" },

    { id: "ac-refill", category: "climate", name: "Заправка кондиціонера" },
    { id: "ac-diagnostics", category: "climate", name: "Діагностика кондиціонера" },
  ],

  // ---------- Марки авто у формі ----------
  // "Інша марка" додається автоматично
  brands: [
    "Audi", "BMW", "Chevrolet", "Citroën", "Daewoo", "Dacia", "Fiat", "Ford", "Honda",
    "Hyundai", "Kia", "Lexus", "Mazda", "Mercedes-Benz", "Mitsubishi", "Nissan", "Opel",
    "Peugeot", "Renault", "Seat", "Skoda", "Subaru", "Suzuki", "Tesla", "Toyota",
    "Volkswagen", "Volvo", "ZAZ",
  ],

  // ---------- Рядок, що біжить під першим екраном ----------
  // Ці роботи чергуються з марками авто
  tickerWorks: [
    "Заміна мотора", "ТО", "Колодки", "Заміна масла", "Ходова", "Ремінь ГРМ", "Гальмівні диски",
    "Діагностика", "Амортизатори", "Шиномонтаж", "Свічки", "Акумулятор", "Антифриз", "Кондиціонер",
  ],

  // ---------- Відгуки ----------
  // Додавайте лише справжні. Поки список порожній, блоку на сайті немає.
  // Приклад: { name: "Ім'я клієнта", text: "Текст відгуку", source: "Google Карти" },
  reviews: [],

  // ---------- Питання й відповіді ----------
  faq: [
    { question: "Скільки коштує ремонт?", answer: "Точну ціну майстер назве після огляду, бо вона залежить від авто й запчастин. Без вашої згоди ремонт не починаємо." },
    { question: "Чи точно моє авто приймуть в обраний час?", answer: "Обраний час є побажанням. Майстер подзвонить і підтвердить його або запропонує найближчий вільний." },
    { question: "Чи можна приїхати зі своїми запчастинами?", answer: "Напишіть про це в описі проблеми. Майстер скаже, чи підійдуть вони до вашого авто." },
    { question: "Що робити, якщо авто не їде?", answer: "Подзвоніть нам і опишіть, що сталося. Підкажемо, чи потрібен евакуатор." },
    { question: "Чи є гарантія на ремонт?", answer: "Умови залежать від виду робіт і запчастин. Майстер назве їх до початку ремонту." },
  ],
};

// Цей рядок потрібен серверу, не видаляйте його
if (typeof module !== "undefined") module.exports = CONFIG;
