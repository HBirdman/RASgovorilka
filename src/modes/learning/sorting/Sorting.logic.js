// src/modes/learning/sorting/Sorting.logic.js
import { shuffle } from '@utils/array';
import { uid } from '@utils/id';
import { getCardsFromCategories } from '@utils/game/pickCards';

export function generateSortingGame(profile, settings) {
  const { categoryIds = [], numCards = 8 } = settings || {};

  const allCards = getCardsFromCategories(profile, categoryIds);
  if (allCards.length === 0) return null;

  // Группируем карточки по категориям; пустые категории пропускаем,
  // чтобы игра запускалась и с небольшим набором карточек
  const cardsByCategory = {};
  const activeCategoryIds = [];
  categoryIds.forEach((catId) => {
    const cards = allCards.filter((c) => c.categoryId === catId);
    if (cards.length > 0) {
      cardsByCategory[catId] = cards;
      activeCategoryIds.push(catId);
    }
  });

  // Для сортировки нужно минимум 2 непустые категории
  if (activeCategoryIds.length < 2) return null;

  // По одной карточке из каждой непустой категории
  const usedOriginalIds = new Set();
  let selectedCards = [];
  activeCategoryIds.forEach((catId) => {
    const catCards = cardsByCategory[catId];
    const card = catCards[Math.floor(Math.random() * catCards.length)];
    usedOriginalIds.add(card.id);
    selectedCards.push({ ...card, id: uid() });
  });

  // Добираем остальные карточки случайно. Целевое количество ограничено
  // тем, сколько карточек всего есть — игра не отказывается из-за малых наборов
  const targetCount = Math.min(numCards, allCards.length);
  const remainingSlots = Math.max(0, targetCount - selectedCards.length);
  if (remainingSlots > 0) {
    const available = shuffle(allCards.filter((c) => !usedOriginalIds.has(c.id)));
    const additional = available.slice(0, remainingSlots).map((c) => ({ ...c, id: uid() }));
    selectedCards = selectedCards.concat(additional);
  }

  // Создаём зоны для активных категорий
  const zones = activeCategoryIds.map((catId) => {
    const cat = profile.categories.find((c) => c.id === catId);
    return {
      categoryId: catId,
      name: cat ? cat.name : 'Без названия',
      items: [],
    };
  });

  return { cards: shuffle(selectedCards), zones };
}