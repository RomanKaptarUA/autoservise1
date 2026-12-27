// Показує chat id, куди бот може надсилати заявки.
// 1. Впишіть токен у файл .env
// 2. Напишіть своєму боту будь-яке повідомлення
// 3. Запустіть: npm run chat-id

const token = (process.env.TELEGRAM_BOT_TOKEN || "").trim();

async function main() {
  if (!token) {
    console.log("Токен не знайдено. Впишіть TELEGRAM_BOT_TOKEN у файл .env і спробуйте ще раз.");
    return;
  }

  const response = await fetch(`https://api.telegram.org/bot${token}/getUpdates`, {
    signal: AbortSignal.timeout(10000),
  });
  const data = await response.json();

  if (!data.ok) {
    console.log("Telegram відповів помилкою:", data.description);
    console.log("Перевірте, чи токен скопійовано повністю.");
    return;
  }

  // Збираємо чати без повторів
  const chats = new Map();
  for (const update of data.result) {
    const event = update.message || update.channel_post || update.my_chat_member;
    if (event) chats.set(event.chat.id, event.chat);
  }

  if (chats.size === 0) {
    console.log("Повідомлень поки немає. Напишіть боту «Привіт» і запустіть команду ще раз.");
    return;
  }

  console.log("Знайдені чати:");
  for (const chat of chats.values()) {
    console.log(`  ${chat.id}  (${chat.title || chat.first_name || chat.type})`);
  }
  console.log("Скопіюйте потрібне число у TELEGRAM_CHAT_ID у файлі .env");
}

// Саму помилку не друкуємо повністю, щоб випадково не показати токен
main().catch((error) => {
  console.log("Не вдалося з'єднатися з Telegram:", error.name);
});
