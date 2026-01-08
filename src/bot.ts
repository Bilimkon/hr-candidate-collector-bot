import { Telegraf, Markup, Context } from "telegraf";
import {
  createOrUpdateCandidate,
  getCandidate,
  getAllCandidates,
  getCandidateById,
  updateCandidateStatus,
  isAdmin,
  addAdmin,
  deleteCandidate,
  type Candidate,
} from "./database";

// Configuration
const BOT_TOKEN = process.env.BOT_TOKEN || "YOUR_BOT_TOKEN_HERE";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "admin123";
const WEBAPP_URL = process.env.WEBAPP_URL || "https://your-webapp-url.com";

const bot = new Telegraf(BOT_TOKEN);

// Session storage for conversation state
const sessions = new Map<
  string,
  {
    step: number;
    data: Partial<Candidate>;
    awaitingAdminPassword?: boolean;
  }
>();

// Position options
const POSITIONS = [
  "Sotuv menejeri",
  "Smm mutaxassisi",
  "Kassa",
  "Operator",
  "Volontyor",
  "Marketolog",
];

// Education levels
const EDUCATION_LEVELS = ["O'rta", "O'rta maxsus", "Oliy"];

// Language levels
const LANGUAGE_LEVELS = [
  "Bilmayman",
  "Boshlang'ich",
  "O'rta",
  "Yuqori",
  "Mukammal",
];

// Steps definition
const STEPS = [
  { key: "position", question: "1️⃣ Babywheels do'konimizda qaysi lavozimda ishlamoqchisiz?", type: "choice", options: POSITIONS },
  { key: "full_name", question: "2️⃣ Ism sharifingizni yozing:", type: "text" },
  { key: "phone", question: "3️⃣ Telefon raqamingizni yozing:", type: "text" },
  { key: "address", question: "4️⃣ Doimiy yashash manzilingizni yozing:", type: "text" },
  { key: "birth_date", question: "5️⃣ O'z tug'ilgan kuningizni 01.01.2000 formatda yozing:", type: "text" },
  { key: "education", question: "6️⃣ Ma'lumotingiz:", type: "choice", options: EDUCATION_LEVELS },
  { key: "work_experience", question: "7️⃣ Oldin qaysi korxonalarda va qaysi lavozimda ishlagansiz?", type: "text" },
  { key: "marital_status", question: "8️⃣ Oila qurganmisiz?", type: "choice", options: ["Ha", "Yo'q"] },
  { key: "family_voice_file_id", question: "9️⃣ Bitta ovozli xabar bilan oilangiz haqida (otangiz, onangiz, farzandlaringiz, yoshlari, ish joylari haqida) to'liq ma'lumot bering:", type: "voice" },
  { key: "russian_level", question: "🔟 Rus tilini qay darajada bilasiz?", type: "choice", options: LANGUAGE_LEVELS },
  { key: "english_level", question: "1️⃣1️⃣ Ingliz tilini qay darajada bilasiz?", type: "choice", options: LANGUAGE_LEVELS },
  { key: "intro_video_file_id", question: "1️⃣2️⃣ Dumaloq video orqali o'zingiz, qiziqishlaringiz, kuchli tomonlaringiz va kuchsiz tomonlaringiz haqida ma'lumot bering (1 daqiqa ichida):", type: "video" },
  { key: "reference_consent", question: "1️⃣3️⃣ Oxirgi ish joyingizdan siz haqingizda so'rashtirishimizga rozimisiz?", type: "choice", options: ["Ha", "Yo'q"] },
  { key: "reference_contact", question: "1️⃣4️⃣ Oxirgi ish joyingizdan kim sizga tavsiya xati bera oladi?\n(Ismi, ishlash joyi, lavozimi, telefon raqamini yozing)", type: "text" },
  { key: "work_duration", question: "1️⃣5️⃣ Bizning do'konda qancha muddat ishlamoqchisiz?", type: "text" },
  { key: "overtime_willing", question: "1️⃣6️⃣ Do'konda ishdan keyin ham qolib ishlash kerak bo'lib qolsa ishlaysizmi?", type: "choice", options: ["Ha", "Yo'q", "Ba'zan"] },
  { key: "health_issues", question: "1️⃣7️⃣ Sog'lig'ingizda muammo yo'qmi?", type: "text" },
  { key: "why_late", question: "1️⃣8️⃣ Nima uchun ayrim odamlar ishga kech kelishadi?", type: "text" },
  { key: "why_steal", question: "1️⃣9️⃣ Nima uchun ayrim insonlar o'g'irlik qilishadi?", type: "text" },
  { key: "why_performance_diff", question: "2️⃣0️⃣ Nima uchun ayrim ishchilar yaxshi ishlashadi, ayrimlari yomon? Bunga sabab nima?", type: "text" },
  { key: "previous_salary", question: "2️⃣1️⃣ Oldingi ishxonangizda qancha maoshga ishlagansiz?", type: "text" },
  { key: "expected_salary", question: "2️⃣2️⃣ Bizning ishxonamizda qancha maoshga ishlamoqchisiz?", type: "text" },
  { key: "courses", question: "2️⃣3️⃣ Qanday kurslarda o'qigansiz?", type: "text" },
];

function getSession(chatId: string) {
  if (!sessions.has(chatId)) {
    sessions.set(chatId, { step: 0, data: {} });
  }
  return sessions.get(chatId)!;
}

function sendQuestion(ctx: Context, step: number) {
  const stepConfig = STEPS[step];
  if (!stepConfig) return;

  if (stepConfig.type === "choice" && stepConfig.options) {
    const keyboard = stepConfig.options.map((opt) => [
      Markup.button.callback(opt, `answer_${step}_${opt}`),
    ]);
    ctx.reply(stepConfig.question, Markup.inlineKeyboard(keyboard));
  } else if (stepConfig.type === "voice") {
    ctx.reply(stepConfig.question + "\n\n🎤 Iltimos, ovozli xabar yuboring.");
  } else if (stepConfig.type === "video") {
    ctx.reply(stepConfig.question + "\n\n🎥 Iltimos, video yuboring (video_note - dumaloq video).");
  } else {
    ctx.reply(stepConfig.question);
  }
}

// Handle web_app_data from mini app
bot.on("web_app_data", async (ctx) => {
  const chatId = ctx.chat.id.toString();
  const telegramUsername = ctx.from?.username || "";

  try {
    const data = JSON.parse(ctx.message.web_app_data.data);

    // Map webapp fields to database fields
    const candidateData: Partial<Candidate> = {
      telegram_id: chatId,
      telegram_username: telegramUsername,
      position: data.position,
      full_name: data.full_name,
      phone: data.phone,
      address: data.address,
      birth_date: data.birth_date,
      education: data.education,
      work_experience: data.work_experience,
      marital_status: data.marital_status,
      russian_level: data.russian_level,
      english_level: data.english_level,
      reference_consent: data.reference_consent,
      reference_contact: data.reference_contact,
      work_duration: data.work_duration,
      overtime_willing: data.overtime_willing,
      health_issues: data.health_issues,
      why_late: data.why_late,
      why_steal: data.why_steal,
      why_performance_diff: data.why_performance_diff,
      previous_salary: data.previous_salary,
      expected_salary: data.expected_salary,
      courses: data.courses,
    };

    createOrUpdateCandidate(candidateData);

    await ctx.reply(
      "✅ Ma'lumotlaringiz qabul qilindi!\n\n" +
        "🎤 Agar oilangiz haqida ovozli xabar yubormoqchi bo'lsangiz, hozir yuboring.\n" +
        "🎥 Video taqdimotingizni ham yuborishingiz mumkin.\n\n" +
        "Tez orada xabar beramiz. Rahmat! 🙏"
    );
  } catch (error) {
    console.error("Error processing web_app_data:", error);
    await ctx.reply("❌ Xatolik yuz berdi. Iltimos, qaytadan urinib ko'ring.");
  }
});

// Start command
bot.command("start", async (ctx) => {
  const chatId = ctx.chat.id.toString();
  const telegramUsername = ctx.from?.username || "";

  // Reset session
  sessions.set(chatId, {
    step: 0,
    data: {
      telegram_id: chatId,
      telegram_username: telegramUsername,
    },
  });

  const buttons = [];

  // Add WebApp button if URL is configured
  if (WEBAPP_URL && WEBAPP_URL !== "https://your-webapp-url.com") {
    buttons.push([
      Markup.button.webApp("📱 Mini App orqali ariza", WEBAPP_URL),
    ]);
  }

  buttons.push([
    Markup.button.callback("📝 Bot orqali ariza topshirish", "start_application"),
  ]);

  await ctx.reply(
    "👋 Salom! Babywheels kompaniyasining HR botiga xush kelibsiz!\n\n" +
      "Bu bot orqali siz bizning kompaniyada ishga ariza topshirishingiz mumkin.\n\n" +
      "📝 Quyidagi savollarga javob bering va arizangizni yuboring.\n\n" +
      "Boshlash uchun quyidagi tugmalardan birini tanlang:",
    Markup.inlineKeyboard(buttons)
  );
});

// Start application
bot.action("start_application", async (ctx) => {
  await ctx.answerCbQuery();
  const chatId = ctx.chat!.id.toString();
  const session = getSession(chatId);
  session.step = 0;
  sendQuestion(ctx, 0);
});

bot.command("apply", async (ctx) => {
  const chatId = ctx.chat.id.toString();
  const telegramUsername = ctx.from?.username || "";

  sessions.set(chatId, {
    step: 0,
    data: {
      telegram_id: chatId,
      telegram_username: telegramUsername,
    },
  });

  sendQuestion(ctx, 0);
});

// Handle choice answers
bot.action(/^answer_(\d+)_(.+)$/, async (ctx) => {
  await ctx.answerCbQuery();
  const chatId = ctx.chat!.id.toString();
  const session = getSession(chatId);

  const stepNum = parseInt(ctx.match[1]);
  const answer = ctx.match[2];

  if (session.step !== stepNum) {
    return ctx.reply("❌ Bu savol uchun javob vaqti o'tdi. Iltimos, joriy savolga javob bering.");
  }

  const stepConfig = STEPS[stepNum];
  session.data[stepConfig.key as keyof Candidate] = answer;

  // Move to next step
  session.step++;

  if (session.step >= STEPS.length) {
    // Save to database
    createOrUpdateCandidate(session.data);
    sessions.delete(chatId);

    await ctx.reply(
      "✅ Ma'lumotlaringiz qabul qilindi!\n\n" +
        "Tez orada xabar beramiz. Rahmat! 🙏"
    );
  } else {
    sendQuestion(ctx, session.step);
  }
});

// Handle text messages
bot.on("text", async (ctx) => {
  const chatId = ctx.chat.id.toString();
  const session = getSession(chatId);

  // Check for admin password
  if (session.awaitingAdminPassword) {
    if (ctx.message.text === ADMIN_PASSWORD) {
      addAdmin(chatId);
      session.awaitingAdminPassword = false;
      await ctx.reply("✅ Siz admin sifatida ro'yxatdan o'tdingiz!");
      return showAdminPanel(ctx);
    } else {
      session.awaitingAdminPassword = false;
      return ctx.reply("❌ Noto'g'ri parol!");
    }
  }

  // Regular application flow
  if (session.step >= STEPS.length) {
    return ctx.reply("📝 Ariza topshirish uchun /apply buyrug'ini yuboring.");
  }

  const stepConfig = STEPS[session.step];

  if (stepConfig.type === "choice") {
    return ctx.reply("❌ Iltimos, yuqoridagi tugmalardan birini tanlang.");
  }

  if (stepConfig.type === "voice") {
    return ctx.reply("❌ Iltimos, ovozli xabar yuboring.");
  }

  if (stepConfig.type === "video") {
    return ctx.reply("❌ Iltimos, video yuboring.");
  }

  // Save text answer
  session.data[stepConfig.key as keyof Candidate] = ctx.message.text;
  session.step++;

  if (session.step >= STEPS.length) {
    // Save to database
    createOrUpdateCandidate(session.data);
    sessions.delete(chatId);

    await ctx.reply(
      "✅ Ma'lumotlaringiz qabul qilindi!\n\n" +
        "Tez orada xabar beramiz. Rahmat! 🙏"
    );
  } else {
    sendQuestion(ctx, session.step);
  }
});

// Handle voice messages
bot.on("voice", async (ctx) => {
  const chatId = ctx.chat.id.toString();
  const session = getSession(chatId);

  const stepConfig = STEPS[session.step];

  if (stepConfig?.type !== "voice") {
    return ctx.reply("❌ Hozir ovozli xabar kutilmayapti. Iltimos, joriy savolga javob bering.");
  }

  session.data[stepConfig.key as keyof Candidate] = ctx.message.voice.file_id;
  session.step++;

  if (session.step >= STEPS.length) {
    createOrUpdateCandidate(session.data);
    sessions.delete(chatId);

    await ctx.reply(
      "✅ Ma'lumotlaringiz qabul qilindi!\n\n" +
        "Tez orada xabar beramiz. Rahmat! 🙏"
    );
  } else {
    sendQuestion(ctx, session.step);
  }
});

// Handle video notes (round videos)
bot.on("video_note", async (ctx) => {
  const chatId = ctx.chat.id.toString();
  const session = getSession(chatId);

  const stepConfig = STEPS[session.step];

  if (stepConfig?.type !== "video") {
    return ctx.reply("❌ Hozir video kutilmayapti. Iltimos, joriy savolga javob bering.");
  }

  session.data[stepConfig.key as keyof Candidate] = ctx.message.video_note.file_id;
  session.step++;

  if (session.step >= STEPS.length) {
    createOrUpdateCandidate(session.data);
    sessions.delete(chatId);

    await ctx.reply(
      "✅ Ma'lumotlaringiz qabul qilindi!\n\n" +
        "Tez orada xabar beramiz. Rahmat! 🙏"
    );
  } else {
    sendQuestion(ctx, session.step);
  }
});

// Handle regular videos too
bot.on("video", async (ctx) => {
  const chatId = ctx.chat.id.toString();
  const session = getSession(chatId);

  const stepConfig = STEPS[session.step];

  if (stepConfig?.type !== "video") {
    return ctx.reply("❌ Hozir video kutilmayapti. Iltimos, joriy savolga javob bering.");
  }

  session.data[stepConfig.key as keyof Candidate] = ctx.message.video.file_id;
  session.step++;

  if (session.step >= STEPS.length) {
    createOrUpdateCandidate(session.data);
    sessions.delete(chatId);

    await ctx.reply(
      "✅ Ma'lumotlaringiz qabul qilindi!\n\n" +
        "Tez orada xabar beramiz. Rahmat! 🙏"
    );
  } else {
    sendQuestion(ctx, session.step);
  }
});

// Admin commands
bot.command("admin", async (ctx) => {
  const chatId = ctx.chat.id.toString();

  if (isAdmin(chatId)) {
    return showAdminPanel(ctx);
  }

  const session = getSession(chatId);
  session.awaitingAdminPassword = true;

  await ctx.reply("🔐 Admin paneliga kirish uchun parolni kiriting:");
});

async function showAdminPanel(ctx: Context) {
  const candidates = getAllCandidates();

  await ctx.reply(
    `👨‍💼 Admin Panel\n\n` +
      `📊 Jami arizalar: ${candidates.length}\n\n` +
      `Buyruqlar:\n` +
      `/list - Barcha arizalarni ko'rish\n` +
      `/view <id> - Ariza tafsilotlari\n` +
      `/approve <id> - Arizani tasdiqlash\n` +
      `/reject <id> - Arizani rad etish\n` +
      `/delete <id> - Arizani o'chirish`
  );
}

bot.command("list", async (ctx) => {
  const chatId = ctx.chat.id.toString();

  if (!isAdmin(chatId)) {
    return ctx.reply("❌ Sizda admin huquqi yo'q!");
  }

  const candidates = getAllCandidates();

  if (candidates.length === 0) {
    return ctx.reply("📭 Hozircha arizalar yo'q.");
  }

  let message = "📋 Arizalar ro'yxati:\n\n";

  for (const candidate of candidates) {
    const statusEmoji =
      candidate.status === "approved"
        ? "✅"
        : candidate.status === "rejected"
        ? "❌"
        : "⏳";

    message +=
      `${statusEmoji} ID: ${candidate.id}\n` +
      `👤 ${candidate.full_name || "Noma'lum"}\n` +
      `📱 ${candidate.phone || "Noma'lum"}\n` +
      `💼 ${candidate.position || "Noma'lum"}\n` +
      `📅 ${candidate.created_at}\n` +
      `—————————————\n`;
  }

  await ctx.reply(message);
});

bot.command("view", async (ctx) => {
  const chatId = ctx.chat.id.toString();

  if (!isAdmin(chatId)) {
    return ctx.reply("❌ Sizda admin huquqi yo'q!");
  }

  const args = ctx.message.text.split(" ");
  const id = parseInt(args[1]);

  if (!id) {
    return ctx.reply("❌ Iltimos, ariza ID sini kiriting. Masalan: /view 1");
  }

  const candidate = getCandidateById(id);

  if (!candidate) {
    return ctx.reply("❌ Bunday ID li ariza topilmadi.");
  }

  const statusEmoji =
    candidate.status === "approved"
      ? "✅ Tasdiqlangan"
      : candidate.status === "rejected"
      ? "❌ Rad etilgan"
      : "⏳ Kutilmoqda";

  let message =
    `📄 Ariza #${candidate.id}\n` +
    `Status: ${statusEmoji}\n\n` +
    `👤 Ism: ${candidate.full_name || "-"}\n` +
    `📱 Telefon: ${candidate.phone || "-"}\n` +
    `📍 Manzil: ${candidate.address || "-"}\n` +
    `🎂 Tug'ilgan kun: ${candidate.birth_date || "-"}\n` +
    `🎓 Ma'lumot: ${candidate.education || "-"}\n` +
    `💼 Lavozim: ${candidate.position || "-"}\n` +
    `💼 Tajriba: ${candidate.work_experience || "-"}\n` +
    `👨‍👩‍👧 Oilaviy holat: ${candidate.marital_status || "-"}\n` +
    `🇷🇺 Rus tili: ${candidate.russian_level || "-"}\n` +
    `🇬🇧 Ingliz tili: ${candidate.english_level || "-"}\n` +
    `✅ Tavsiya roziligi: ${candidate.reference_consent || "-"}\n` +
    `📞 Tavsiya kontakti: ${candidate.reference_contact || "-"}\n` +
    `⏰ Ishlash muddati: ${candidate.work_duration || "-"}\n` +
    `⏰ Qo'shimcha ish: ${candidate.overtime_willing || "-"}\n` +
    `🏥 Sog'liq: ${candidate.health_issues || "-"}\n` +
    `❓ Kechikish sababi: ${candidate.why_late || "-"}\n` +
    `❓ O'g'irlik sababi: ${candidate.why_steal || "-"}\n` +
    `❓ Ishlash farqi: ${candidate.why_performance_diff || "-"}\n` +
    `💰 Oldingi maosh: ${candidate.previous_salary || "-"}\n` +
    `💰 Kutilayotgan maosh: ${candidate.expected_salary || "-"}\n` +
    `📚 Kurslar: ${candidate.courses || "-"}\n` +
    `📅 Yuborilgan: ${candidate.created_at}`;

  await ctx.reply(message);

  // Send voice message if available
  if (candidate.family_voice_file_id) {
    await ctx.reply("🎤 Oila haqida ovozli xabar:");
    await ctx.telegram.sendVoice(chatId, candidate.family_voice_file_id);
  }

  // Send video if available
  if (candidate.intro_video_file_id) {
    await ctx.reply("🎥 Video taqdimot:");
    try {
      await ctx.telegram.sendVideoNote(chatId, candidate.intro_video_file_id);
    } catch {
      await ctx.telegram.sendVideo(chatId, candidate.intro_video_file_id);
    }
  }
});

bot.command("approve", async (ctx) => {
  const chatId = ctx.chat.id.toString();

  if (!isAdmin(chatId)) {
    return ctx.reply("❌ Sizda admin huquqi yo'q!");
  }

  const args = ctx.message.text.split(" ");
  const id = parseInt(args[1]);

  if (!id) {
    return ctx.reply("❌ Iltimos, ariza ID sini kiriting. Masalan: /approve 1");
  }

  const candidate = getCandidateById(id);
  if (!candidate) {
    return ctx.reply("❌ Bunday ID li ariza topilmadi.");
  }

  updateCandidateStatus(id, "approved");

  // Notify candidate
  try {
    await ctx.telegram.sendMessage(
      candidate.telegram_id,
      "🎉 Tabriklaymiz! Sizning arizangiz tasdiqlandi.\n\nTez orada siz bilan bog'lanamiz."
    );
  } catch (e) {
    console.log("Could not notify candidate:", e);
  }

  await ctx.reply(`✅ Ariza #${id} tasdiqlandi.`);
});

bot.command("reject", async (ctx) => {
  const chatId = ctx.chat.id.toString();

  if (!isAdmin(chatId)) {
    return ctx.reply("❌ Sizda admin huquqi yo'q!");
  }

  const args = ctx.message.text.split(" ");
  const id = parseInt(args[1]);

  if (!id) {
    return ctx.reply("❌ Iltimos, ariza ID sini kiriting. Masalan: /reject 1");
  }

  const candidate = getCandidateById(id);
  if (!candidate) {
    return ctx.reply("❌ Bunday ID li ariza topilmadi.");
  }

  updateCandidateStatus(id, "rejected");

  // Notify candidate
  try {
    await ctx.telegram.sendMessage(
      candidate.telegram_id,
      "Hurmatli nomzod,\n\nAfsuski, arizangiz rad etildi. Kelgusida omad tilaymiz!"
    );
  } catch (e) {
    console.log("Could not notify candidate:", e);
  }

  await ctx.reply(`❌ Ariza #${id} rad etildi.`);
});

bot.command("delete", async (ctx) => {
  const chatId = ctx.chat.id.toString();

  if (!isAdmin(chatId)) {
    return ctx.reply("❌ Sizda admin huquqi yo'q!");
  }

  const args = ctx.message.text.split(" ");
  const id = parseInt(args[1]);

  if (!id) {
    return ctx.reply("❌ Iltimos, ariza ID sini kiriting. Masalan: /delete 1");
  }

  const candidate = getCandidateById(id);
  if (!candidate) {
    return ctx.reply("❌ Bunday ID li ariza topilmadi.");
  }

  deleteCandidate(id);
  await ctx.reply(`🗑️ Ariza #${id} o'chirildi.`);
});

// Help command
bot.command("help", async (ctx) => {
  await ctx.reply(
    "🤖 Babywheels HR Bot\n\n" +
      "Mavjud buyruqlar:\n" +
      "/start - Botni boshlash\n" +
      "/apply - Ariza topshirish\n" +
      "/admin - Admin paneliga kirish\n" +
      "/help - Yordam"
  );
});

// Create data directory
import { mkdir } from "fs/promises";
await mkdir(new URL("../data", import.meta.url), { recursive: true });

// Start bot
console.log("🤖 HR Bot ishga tushdi...");
bot.launch();

// Enable graceful stop
process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));
