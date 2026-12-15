// src/config/defaultData/index.js
import { uid } from '@utils/id';
import { autoDetectCard } from '@utils/inflect';
import { CATEGORIES, FAVORITES_CATEGORY_ID } from './categories';
import { CARD_BANK } from '@config/cardBank';
import { QUICK_BUTTONS } from './quickButtons';
import { YESNO_BUTTONS } from './yesnoButtons';
import { SCHEDULE_TEMPLATES } from './scheduleTemplates';
import { SCHEDULE_DAY_MAPPING } from './scheduleDayMapping';
import { DEFAULT_LEARNING_SETTINGS, DEFAULT_GAMES_SETTINGS } from './defaultSettings';

export { DEFAULT_GLOBAL_SETTINGS } from './defaultSettings';

/**
 * Собирает карточки профиля для категории из банка (CARD_BANK).
 * Совпадение категории — без учёта регистра ('Semiy' === 'semiy'),
 * иначе категория «Семья» получала пустой набор карточек.
 * raw.imageFolder позволяет ссылаться на картинки другой папки (например,
 * карточки «Эмоции» используют изображения из папки «glagoli»).
 */
export function buildCardsForCategory(cat) {
  const catIdNorm = String(cat.id || '').toLowerCase();
  const sourceCards =
    cat.id === 'dictionary'
      ? CARD_BANK
      : CARD_BANK.filter(
          (item) => String(item.category || '').toLowerCase() === catIdNorm
        );

  return sourceCards.map((raw) => {
    const folder = raw.imageFolder || raw.category || cat.id;
    const card = {
      id: uid(),
      text: raw.word.charAt(0).toUpperCase() + raw.word.slice(1),
      emoji: raw.emoji || '🖼️',
      wordType: raw.wordType || cat.wordType,
      gender: raw.gender || null,
      animate: false,
      imageId: null,
      imagePath: `cards/${folder}/${raw.filename || raw.word + '.webp'}`,
      forms: null,
      variants: raw.variants || [],
    };

    if (['noun', 'pronoun', 'adjective'].includes(card.wordType)) {
      autoDetectCard(card);
    }
    return card;
  });
}

export function createDefaultProfile(name = 'дом', icon = 'profile-default') {
  const categories = CATEGORIES.map((cat) => ({ ...cat }));

  const cards = {};
  categories.forEach((cat) => {
    cards[cat.id] = buildCardsForCategory(cat);
  });

  const quickButtons = QUICK_BUTTONS.map((btn) => {
    const bankItem = CARD_BANK.find((item) => item.word.toLowerCase() === btn.text.toLowerCase());
    return {
      ...btn,
      id: uid(),
      imageId: null,
      imagePath: bankItem ? `cards/${bankItem.category}/${bankItem.filename}` : null,
      forms: null,
    };
  });

  const yesnoButtons = YESNO_BUTTONS.map((btn) => ({
    ...btn,
    id: uid(),
    imageId: null,
    forms: null,
  }));

  const scheduleTemplates = SCHEDULE_TEMPLATES.map((template) => ({
    ...template,
    id: uid(),
    events: template.events.map((event) => ({
      ...event,
      id: uid(),
      imageId: null,
    })),
  }));

  const scheduleDayMapping = {};
  const weekdayTemplate = scheduleTemplates.find((t) => t.name === 'Будний день');
  const weekendTemplate = scheduleTemplates.find((t) => t.name === 'Выходной день');
  if (weekdayTemplate && weekendTemplate) {
    for (const day in SCHEDULE_DAY_MAPPING) {
      const templateName = SCHEDULE_DAY_MAPPING[day];
      if (templateName === 'wd' && weekdayTemplate) scheduleDayMapping[day] = weekdayTemplate.id;
      else if (templateName === 'we' && weekendTemplate)
        scheduleDayMapping[day] = weekendTemplate.id;
    }
  }

  const learningSettings = JSON.parse(JSON.stringify(DEFAULT_LEARNING_SETTINGS));
  // «Избранное» — личная подборка пользователя и в обучающие игры не входит
  const categoryIds = categories
    .filter((c) => c.id !== FAVORITES_CATEGORY_ID)
    .map((c) => c.id);
  learningSettings.quiz.categoryIds = [...categoryIds];
  learningSettings.guess.categoryIds = [...categoryIds];
  learningSettings.sorting.categoryIds = [...categoryIds];

  const gamesSettings = JSON.parse(JSON.stringify(DEFAULT_GAMES_SETTINGS));
  gamesSettings.memory.categoryIds = [...categoryIds];

  return {
    id: uid(),
    name,
    icon,
    categories,
    cards,
    quickButtons,
    yesnoButtons,
    scheduleTemplates,
    scheduleDayMapping,
    scheduleDailyState: {},
    modeOrder: ['say', 'write', 'stories', 'learning', 'games', 'yesno', 'schedule'], // <-- Добавили stories
    hiddenModes: [],
    stories: [],
    learningSettings,
    gamesSettings,
  };
}

/**
 * Пополняет карточки категории из банка (CARD_BANK): добавляет все карточки
 * категории, которых ещё нет (сравнение по тексту без учёта регистра).
 *
 * @param {Object} profile профиль (мутируется)
 * @param {string} catId id категории
 * @returns {number} сколько карточек добавлено
 */
export function replenishCategoryFromBank(profile, catId) {
  const cat = (profile.categories || []).find((c) => c.id === catId);
  if (!cat) return 0;

  if (!Array.isArray(profile.cards[catId])) profile.cards[catId] = [];

  const existingTexts = new Set(
    profile.cards[catId].map((c) => String(c.text || '').trim().toLowerCase())
  );

  const newCards = buildCardsForCategory(cat).filter(
    (c) => !existingTexts.has(String(c.text || '').trim().toLowerCase())
  );

  profile.cards[catId].push(...newCards);
  return newCards.length;
}

/**
 * Одноразовый ремонт сохранённых данных: категории, в которых пустой набор
 * карточек, пополняются из банка (например, «Семья» и «Эмоции» были пустыми
 * из-за бага с регистром 'Semiy'/'semiy'). Вызывается при загрузке данных
 * и больше не выполняется (флаг emptyCategoriesRepaired в appData).
 *
 * @param {Object} appData данные из IndexedDB
 * @returns {number} сколько категорий пополнено
 */
export function repairEmptyCategories(appData) {
  if (!appData || !Array.isArray(appData.profiles)) return 0;
  let fixed = 0;

  for (const profile of appData.profiles) {
    if (!profile || !Array.isArray(profile.categories) || !profile.cards) continue;
    for (const cat of profile.categories) {
      if (Array.isArray(profile.cards[cat.id]) && profile.cards[cat.id].length === 0) {
        const cards = buildCardsForCategory(cat);
        if (cards.length > 0) {
          profile.cards[cat.id] = cards;
          fixed += 1;
        }
      }
    }
  }

  return fixed;
}

/**
 * Одноразовый ремонт: в профиль добавляются категории, которые есть в CATEGORIES,
 * но отсутствуют в профиле (например, «Домашние животные» и «Птицы», добавленные
 * в 1.1.5; «Цвета» — позже), — вместе с карточками из банка. Новые категории
 * также попадают в списки categoryIds настроек обучения и игр (если они есть
 * в профиле). Вызывается при загрузке данных и больше не выполняется
 * (флаги defaultCategories115Added / colorsCategoryAdded в appData).
 * Категория «Избранное» здесь НЕ обрабатывается — см. ensureFavoritesCategory.
 *
 * @param {Object} appData данные из IndexedDB
 * @returns {number} сколько категорий добавлено суммарно по всем профилям
 */
export function addMissingDefaultCategories(appData) {
  if (!appData || !Array.isArray(appData.profiles)) return 0;
  let added = 0;

  for (const profile of appData.profiles) {
    if (!profile || !Array.isArray(profile.categories) || !profile.cards) continue;

    const existingIds = new Set(
      profile.categories.map((c) => String(c.id || '').toLowerCase())
    );
    // «Избранное» обрабатывает отдельная миграция ensureFavoritesCategory:
    // она создаёт категорию пустой и всегда ставит её в начало списка.
    const missing = CATEGORIES.filter(
      (cat) =>
        String(cat.id || '').toLowerCase() !== FAVORITES_CATEGORY_ID &&
        !existingIds.has(String(cat.id || '').toLowerCase())
    );
    if (missing.length === 0) continue;

    for (const cat of missing) {
      const newCat = { ...cat };
      profile.categories.push(newCat);
      profile.cards[newCat.id] = buildCardsForCategory(newCat);
      added += 1;

      const lists = [
        profile.learningSettings?.quiz?.categoryIds,
        profile.learningSettings?.guess?.categoryIds,
        profile.learningSettings?.sorting?.categoryIds,
        profile.gamesSettings?.memory?.categoryIds,
      ];
      for (const list of lists) {
        if (Array.isArray(list) && !list.includes(newCat.id)) list.push(newCat.id);
      }
    }
  }

  return added;
}

/**
 * Одноразовый ремонт: категория «Избранное» всегда ПЕРВАЯ в списке категорий.
 * Если категории нет в профиле — она создаётся пустой (её карточки пользователь
 * добавляет кнопкой «+» в режиме редактирования, а не из банка). Если категория
 * есть, но стоит не первой — переносится в начало списка. Вызывается при загрузке
 * данных и больше не выполняется (флаг favoritesCategoryAdded в appData).
 *
 * @param {Object} appData данные из IndexedDB
 * @returns {number} сколько профилей изменено
 */
export function ensureFavoritesCategory(appData) {
  if (!appData || !Array.isArray(appData.profiles)) return 0;
  let fixed = 0;

  for (const profile of appData.profiles) {
    if (!profile || !Array.isArray(profile.categories) || !profile.cards) continue;

    let fav = profile.categories.find(
      (c) => String(c.id || '').toLowerCase() === FAVORITES_CATEGORY_ID
    );

    if (!fav) {
      fav = {
        id: FAVORITES_CATEGORY_ID,
        name: 'Избранное',
        wordType: 'other',
        imagePath: 'cards/izbrannoe/избранное.svg',
      };
      profile.categories.unshift(fav);
      profile.cards[FAVORITES_CATEGORY_ID] = [];
      fixed += 1;
    }

    const idx = profile.categories.indexOf(fav);
    if (idx > 0) {
      profile.categories.splice(idx, 1);
      profile.categories.unshift(fav);
      fixed += 1;
    }
  }

  return fixed;
}
