import type { Locale } from "@/lib/i18n-core";
import type { View } from "./AvatarFigure";

export type Mood =
  | "idle"
  | "happy"
  | "think"
  | "wow"
  | "wink"
  | "sad"
  | "laugh"
  | "wave"
  | "point"
  | "listen"
  | "cool"
  | "sleepy"
  | "determined";
export const MOODS: Mood[] = [
  "idle",
  "happy",
  "think",
  "wow",
  "wink",
  "sad",
  "laugh",
  "wave",
  "point",
  "listen",
  "cool",
  "sleepy",
  "determined",
];

/** Avatar bosishi mumkin bo'lgan amallar — AI javobidagi {do:...} faqat shu ro'yxatdan. */
export const ACTIONS = ["work", "about", "log", "wall", "contact", "bug", "terminal"] as const;
export type Action = (typeof ACTIONS)[number];

/** Tana harakatlari — AI javobidagi {move:...} faqat shu ro'yxatdan (3D figura ijro etadi). */
export const MOVES = ["wave", "jump", "dance", "think", "point", "spin", "laugh"] as const;
export type Move = (typeof MOVES)[number];

/** Tanishuv qadami. `build` — shu qadamda "quriladigan" bo'lim id'si. */
type Line = { text: string; mood: Mood; build?: string; view?: View };

type Script = {
  intro: Line[];
  sleepy: string;
  wake: string;
  showMe: string;
  later: string;
  skip: string;
  voiceOn: string;
  voiceOff: string;
  bugGo: string;
  bugYes: string;
  bugMiss: string;
  callMe: string;
  yes: string[];
  quips: string[];
  caught: string[];
  found: string;
  complete: string;
  placeholder: string;
  send: string;
  listenOn: string;
  listenOff: string;
  listening: string;
  micDenied: string;
  noMic: string;
  hide: string;
  replay: string;
  chatTitle: string;
  close: string;
  open: string;
  tooMany: string;
  privacy: string;
  offline: { contact: string; work: string; game: string; about: string; fallback: string };
};

const uz: Script = {
  intro: [
    { text: "Salom! Siz Muhammad Xoliqulovning portfolio saytidasiz. Men uning kichkina nusxasiman.", mood: "wave" },
    { text: "Bu sayt tayyor ko'rinyaptimi? Keling, uni ko'zingiz oldida noldan quramiz!", mood: "wink", build: "" },
    { text: "Avval poydevor: ism, kasb va bitta prompt. Mana!", mood: "determined", build: "home", view: "back" },
    { text: "Endi loyihalar. Hammasi bitta joyda, eng asosiysi — AI Motion Studio.", mood: "cool", build: "work", view: "back" },
    { text: "Bu yer men haqimda: o'qish, ko'nikmalar va hayotimdan lavhalar.", mood: "happy", build: "about" },
    { text: "Build log — tajribam terminal tilida yozilgan.", mood: "think", build: "log", view: "side" },
    { text: "Mehmonlar devori. Ketishdan oldin stiker yopishtirib keting!", mood: "wave", build: "wall" },
    { text: "Va aloqa. Tayyor! Sayt qurildi. Lekin ichida o'yin yashiringan… Ko'rsataymi?", mood: "wink", build: "contact" },
  ],
  sleepy: "Zerikib uxlab qoldim… menga bosing!",
  wake: "Uyg'ondim! Gaplashamizmi?",
  showMe: "Ha, ko'rsat!",
  later: "Keyinroq",
  skip: "O'tkazib yuborish",
  voiceOn: "Ovozni yoqish",
  voiceOff: "Ovozni o'chirish",
  bugGo: "Qarang, saytga bug kirib qoldi! Tez, ustiga bosib tuting!",
  bugYes: "Zo'r! Birinchi bug sizniki. Saytda yana 5 ta yashirin stiker bor, hammasini topganga sirli sertifikat ochiladi.",
  bugMiss: "Qochib ketdi! Mayli, ular yana keladi. Saytda 5 ta yashirin stiker ham bor, qidirib ko'ring.",
  callMe: "Gaplashmoqchi bo'lsangiz, menga bosing yoki mikrofonni yoqib “Muhammad” deb chaqiring.",
  yes: ["Ha? Eshitaman!", "Labbay, gapiring!", "Shu yerdaman!"],
  quips: [
    "Psst… klaviaturada / tugmasini bosib ko'ring.",
    "Rasmdagi burchakka diqqat qildingizmi?",
    "Sahifaning eng pastida ham nimadir bor…",
    "Devorga stiker yopishtirib, iz qoldirib keting!",
    "Zerikdingizmi? Menga bosing, gaplashamiz.",
  ],
  caught: ["Ajoyib!", "Ana endi!", "Yana bittasi kamaydi!", "Qoyil!"],
  found: "Stiker topildi! Davom eting!",
  complete: "Hammasini topdingiz! Siz haqiqiy kashfiyotchisiz!",
  placeholder: "Savolingizni yozing…",
  send: "Yuborish",
  listenOn: "Ovoz bilan chaqirish",
  listenOff: "Tinglashni to'xtatish",
  listening: "Tinglayapman · “Muhammad” deb chaqiring",
  micDenied: "Mikrofonga ruxsat berilmadi. Yozib yuborsangiz ham bo'ladi.",
  noMic: "Brauzeringiz ovozni tanimaydi, yozib yuboring.",
  hide: "Yashirish",
  replay: "Tanishuvni qayta ko'rish",
  chatTitle: "Mini Muhammad",
  close: "Yopish",
  open: "Avatar bilan gaplashish",
  tooMany: "Biroz dam olay, bir daqiqadan keyin yana so'rang.",
  privacy: "Ismimni aytgandagina javob beraman. Faqat undan keyingi savol yuboriladi.",
  offline: {
    contact: "Bemalol! Pastdagi aloqa bo'limidan yozing, Muhammad tez javob beradi.",
    work: "Mana, uning eng yaxshi ishlari shu yerda.",
    game: "O'ynaymizmi? Mana, bitta bug chiqardim, tuting!",
    about: "Uning o'zi haqida mana bu bo'limda yozilgan.",
    fallback: "Hozir miyam biroz uxlab qoldi. Bu savolni aloqa bo'limidan Muhammadning o'ziga yozing.",
  },
};

const en: Script = {
  intro: [
    { text: "Hi! You're on Muhammad Xoliqulov's portfolio. I'm his tiny copy.", mood: "wave" },
    { text: "Looks finished, right? Let's build it from scratch, right in front of you!", mood: "wink", build: "" },
    { text: "First the foundation: a name, a role and one prompt. There!", mood: "determined", build: "home", view: "back" },
    { text: "Now the projects. All in one place, the main one is AI Motion Studio.", mood: "cool", build: "work", view: "back" },
    { text: "This is about me: studies, skills and moments from my life.", mood: "happy", build: "about" },
    { text: "The build log: my experience, written in terminal.", mood: "think", build: "log", view: "side" },
    { text: "The guest wall. Leave a sticker before you go!", mood: "wave", build: "wall" },
    { text: "And contact. Done, the site is built! But there's a game hidden inside… Want to see?", mood: "wink", build: "contact" },
  ],
  sleepy: "Got bored and dozed off… click me!",
  wake: "I'm awake! Want to chat?",
  showMe: "Yes, show me!",
  later: "Later",
  skip: "Skip",
  voiceOn: "Turn voice on",
  voiceOff: "Turn voice off",
  bugGo: "Look, a bug got into the site! Quick, click it!",
  bugYes: "Nice! First bug's yours. There are 5 secret stickers too, and finding them all unlocks a secret certificate.",
  bugMiss: "It got away! Don't worry, more will come. There are 5 secret stickers hidden too.",
  callMe: "Want to chat? Click me, or turn on the mic and say “Muhammad”.",
  yes: ["Yes? I'm listening!", "Go ahead!", "I'm here!"],
  quips: [
    "Psst… try pressing / on your keyboard.",
    "Did you check the corner of the photo?",
    "There's something at the very bottom of the page…",
    "Leave a sticker on the wall before you go!",
    "Bored? Click me and let's talk.",
  ],
  caught: ["Awesome!", "Got it!", "One less bug!", "Nice catch!"],
  found: "Sticker found! Keep going!",
  complete: "You found them all! A true explorer!",
  placeholder: "Ask me anything…",
  send: "Send",
  listenOn: "Call me by voice",
  listenOff: "Stop listening",
  listening: "Listening · say “Muhammad”",
  micDenied: "No mic permission. You can type instead.",
  noMic: "Your browser can't recognise speech, please type.",
  hide: "Hide",
  replay: "Replay the intro",
  chatTitle: "Mini Muhammad",
  close: "Close",
  open: "Talk to the avatar",
  tooMany: "Let me catch my breath, ask again in a minute.",
  privacy: "I only answer when you say my name. Only the question after it is sent.",
  offline: {
    contact: "Sure! Write through the contact section below, Muhammad replies fast.",
    work: "Here are his best projects.",
    game: "Let's play! I just released a bug, catch it!",
    about: "Everything about him is right here.",
    fallback: "My brain is napping right now. Ask Muhammad himself through the contact section.",
  },
};

const ru: Script = {
  intro: [
    { text: "Привет! Вы на портфолио Мухаммада Холикулова. Я его маленькая копия.", mood: "wave" },
    { text: "Сайт выглядит готовым? Давайте соберём его с нуля прямо у вас на глазах!", mood: "wink", build: "" },
    { text: "Сначала фундамент: имя, роль и один промпт. Вот!", mood: "determined", build: "home", view: "back" },
    { text: "Теперь проекты. Все в одном месте, главный — AI Motion Studio.", mood: "cool", build: "work", view: "back" },
    { text: "Здесь обо мне: учёба, навыки и моменты из жизни.", mood: "happy", build: "about" },
    { text: "Build log — мой опыт на языке терминала.", mood: "think", build: "log", view: "side" },
    { text: "Стена гостей. Оставьте стикер перед уходом!", mood: "wave", build: "wall" },
    { text: "И контакты. Готово, сайт собран! Но внутри спрятана игра… Показать?", mood: "wink", build: "contact" },
  ],
  sleepy: "Заскучал и задремал… нажмите на меня!",
  wake: "Я проснулся! Поболтаем?",
  showMe: "Да, покажи!",
  later: "Позже",
  skip: "Пропустить",
  voiceOn: "Включить голос",
  voiceOff: "Выключить голос",
  bugGo: "Смотрите, на сайт заполз баг! Скорее, нажмите на него!",
  bugYes: "Отлично! Первый баг ваш. На сайте ещё 5 секретных стикеров, а за все — секретный сертификат.",
  bugMiss: "Убежал! Ничего, они ещё вернутся. А ещё здесь спрятано 5 стикеров.",
  callMe: "Хотите поговорить? Нажмите на меня или включите микрофон и скажите «Мухаммад».",
  yes: ["Да? Слушаю!", "Говорите!", "Я здесь!"],
  quips: [
    "Псс… нажмите / на клавиатуре.",
    "Вы заглядывали в уголок фотографии?",
    "В самом низу страницы тоже кое-что есть…",
    "Оставьте стикер на стене!",
    "Скучно? Нажмите на меня, поболтаем.",
  ],
  caught: ["Супер!", "Есть!", "Минус один баг!", "Ловко!"],
  found: "Стикер найден! Продолжайте!",
  complete: "Вы нашли всё! Настоящий исследователь!",
  placeholder: "Спросите что угодно…",
  send: "Отправить",
  listenOn: "Звать голосом",
  listenOff: "Перестать слушать",
  listening: "Слушаю · скажите «Мухаммад»",
  micDenied: "Нет доступа к микрофону. Можно написать.",
  noMic: "Браузер не распознаёт речь, напишите, пожалуйста.",
  hide: "Скрыть",
  replay: "Показать знакомство снова",
  chatTitle: "Мини-Мухаммад",
  close: "Закрыть",
  open: "Поговорить с аватаром",
  tooMany: "Дайте отдышаться, спросите через минуту.",
  privacy: "Отвечаю, только когда зовут по имени. Отправляется лишь вопрос после имени.",
  offline: {
    contact: "Конечно! Напишите через раздел контактов ниже, Мухаммад быстро ответит.",
    work: "Вот его лучшие проекты.",
    game: "Играем! Я выпустил баг, ловите!",
    about: "Всё о нём — вот здесь.",
    fallback: "Мой мозг сейчас дремлет. Спросите Мухаммада напрямую через контакты.",
  },
};

export const SCRIPT: Record<Locale, Script> = { uz, en, ru };
export const avatarText = (locale: Locale) => SCRIPT[locale] ?? uz;

export const LANG_TAG: Record<Locale, string> = { uz: "uz-UZ", en: "en-US", ru: "ru-RU" };

/** Ism chaqiruvi — "Muhammad" (tanib olish turli yozishi mumkin). */
export const WAKE = /(muhammad|muhammed|mohammad|mohammed|muxammad|mukhammad|мухаммад|мухамед|мухаммед|мохаммед)/i;

/** Kalit yo'q bo'lganda — oddiy kalit so'zlar bo'yicha javob. */
export function offlineAnswer(q: string, locale: Locale): { text: string; mood: Mood; act?: Action } {
  const o = avatarText(locale).offline;
  const s = q.toLowerCase();
  if (/(aloqa|bog'lan|bog‘lan|yoz|ishga|hire|contact|email|telegram|связ|контакт|нанять)/.test(s))
    return { text: o.contact, mood: "happy", act: "contact" };
  if (/(loyiha|ish|project|work|portfolio|проект|работ)/.test(s)) return { text: o.work, mood: "wow", act: "work" };
  if (/(o'yin|o‘yin|bug|stiker|game|play|sticker|игр|баг|стикер)/.test(s))
    return { text: o.game, mood: "laugh", act: "bug" };
  if (/(kim|haqida|who|about|кто|о нём|о нем)/.test(s)) return { text: o.about, mood: "happy", act: "about" };
  return { text: o.fallback, mood: "sad" };
}

/** AI javobidan teglarni ajratish. Faqat ruxsat etilgan qiymatlar. */
export function parseReply(raw: string): { text: string; mood: Mood | null; act: Action | null; move: Move | null } {
  const moodMatch = raw.match(/\{mood:([a-z]+)\}/i);
  const actMatch = raw.match(/\{do:([a-z]+)\}/i);
  const moveMatch = raw.match(/\{move:([a-z]+)\}/i);
  const move = moveMatch && (MOVES as readonly string[]).includes(moveMatch[1]!.toLowerCase())
    ? (moveMatch[1]!.toLowerCase() as Move)
    : null;
  const mood = moodMatch && (MOODS as string[]).includes(moodMatch[1]!.toLowerCase())
    ? (moodMatch[1]!.toLowerCase() as Mood)
    : null;
  const act = actMatch && (ACTIONS as readonly string[]).includes(actMatch[1]!.toLowerCase())
    ? (actMatch[1]!.toLowerCase() as Action)
    : null;
  const text = raw
    .replace(/\{[a-z]+(:[a-z]*)?\}?/gi, "")
    .replace(/[*_#`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return { text, mood, act, move };
}
