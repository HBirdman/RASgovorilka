// src/state/actions.js
import { loadAppData, saveAppData, mutateAppData } from '@storage/appStorage';
import { getState, setState } from './store';
import {
  createDefaultProfile,
  repairEmptyCategories,
  addMissingDefaultCategories,
  ensureFavoritesCategory,
} from '@config/defaultData';
import { DEFAULT_GLOBAL_SETTINGS } from '@config/defaultData/defaultSettings';
import { logger } from '@utils/logger';

export async function loadInitialState() {
  logger.debug('Loading initial state');
  const data = await loadAppData();

  if (data && data.profiles?.length) {
    // Одноразовый ремонт: пустые категории (например, из-за бага с 'Semiy')
    // пополняются карточками из банка. Флаг гарантирует единичный запуск.
    if (!data.emptyCategoriesRepaired) {
      const fixed = repairEmptyCategories(data);
      data.emptyCategoriesRepaired = true;
      if (fixed > 0) {
        await saveAppData(data);
        logger.info(`Empty categories repaired: ${fixed}`);
      }
    }

    // Одноразовое добавление: новые категории по умолчанию («Домашние животные»,
    // «Птицы») появляются в существующих профилях вместе с карточками из банка.
    if (!data.defaultCategories115Added) {
      const addedCats = addMissingDefaultCategories(data);
      data.defaultCategories115Added = true;
      if (addedCats > 0) {
        await saveAppData(data);
        logger.info(`Default categories added: ${addedCats}`);
      }
    }

    // Одноразовое добавление: категория «Цвета» появляется в существующих
    // профилях вместе с карточками из банка (тот же механизм, что и в 1.1.5:
    // функция добавляет только категории, которых нет в профиле).
    if (!data.colorsCategoryAdded) {
      const addedCats = addMissingDefaultCategories(data);
      data.colorsCategoryAdded = true;
      if (addedCats > 0) {
        await saveAppData(data);
        logger.info(`Default categories added: ${addedCats}`);
      }
    }

    // Одноразовое добавление: категория «Избранное» — всегда ПЕРВАЯ в списке.
    // Создаётся пустой: пользователь наполняет её кнопкой «+» в режиме
    // редактирования, выбирая карточки из библиотеки (Say.favoritesPicker.js).
    if (!data.favoritesCategoryAdded) {
      const fixed = ensureFavoritesCategory(data);
      data.favoritesCategoryAdded = true;
      if (fixed > 0) {
        await saveAppData(data);
        logger.info(`Favorites category ensured: ${fixed}`);
      }
    }

    setState({
      currentProfileId: data.activeProfileId || null,
      globalSettings: { ...DEFAULT_GLOBAL_SETTINGS, ...(data.globalSettings || {}) },
      profiles: data.profiles || [],
    });

    const state = getState();
    const profile = state.profiles.find((p) => p.id === state.currentProfileId);
    if (profile) {
      setState({
        modeOrder: profile.modeOrder || [],
        hiddenModes: profile.hiddenModes || [],
      });
      logger.debug(`Loaded profile: ${profile.id} (${profile.name})`);
    }
  } else {
    logger.info('No data found, creating default profile');
    const defaultProfile = createDefaultProfile();
    const newData = {
      profiles: [defaultProfile],
      activeProfileId: defaultProfile.id,
      globalSettings: { ...DEFAULT_GLOBAL_SETTINGS },
      activityStates: {},
    };
    await saveAppData(newData);
    setState({
      profiles: newData.profiles,
      currentProfileId: newData.activeProfileId,
      globalSettings: newData.globalSettings,
      modeOrder: defaultProfile.modeOrder || [],
      hiddenModes: defaultProfile.hiddenModes || [],
    });
    logger.info(`Default profile created: ${defaultProfile.id}`);
  }
  logger.debug('Initial state loaded');
  return getState();
}

export async function savePersistentState() {
  logger.debug('Saving persistent state');
  const state = getState();
  const ok = await mutateAppData((data) => {
    data.activeProfileId = state.currentProfileId;
    data.globalSettings = state.globalSettings;
    data.profiles = state.profiles;
  });
  if (!ok) {
    logger.error('savePersistentState: no app data');
    return false;
  }
  logger.debug('Persistent state saved');
  return true;
}

export function getActiveProfile() {
  const state = getState();
  const profile = state.profiles.find((p) => p.id === state.currentProfileId) || null;
  if (profile) {
    logger.debug(`getActiveProfile: ${profile.id} (${profile.name})`);
  } else {
    logger.warn('getActiveProfile: no active profile');
  }
  return profile;
}
