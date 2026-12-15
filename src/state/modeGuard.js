// src/state/modeGuard.js
import { getState, setState } from './store';
import { getActiveProfile } from './actions';
import { toast } from '@utils/toast';

/**
 * Заблокирован ли текущий режим закреплённой категорией?
 * Закреплённая булавкой категория (см. Say.categories.js) запрещает
 * переключение режимов, пока пользователь её не открепит.
 * Актуально только в режиме «Сказать» — там живут категории.
 */
export function isPinnedCategoryActive() {
  const state = getState();
  if (state.currentMode !== 'say') return false;

  const profile = getActiveProfile();
  if (!profile || !Array.isArray(profile.categories)) return false;

  const currentId = state.currentCategoryId || profile.categories[0]?.id;
  const cat = profile.categories.find((c) => c.id === currentId);
  return !!(cat && cat.pinned);
}

/**
 * Единая точка переключения режимов: не даёт уйти из «Сказать»,
 * пока активная категория закреплена булавкой.
 * Все места рендера ModeBar обязаны переключать режим через эту функцию.
 */
export function changeMode(modeId) {
  if (isPinnedCategoryActive()) {
    toast('Категория закреплена булавкой — сначала открепите её');
    return false;
  }
  setState({ currentMode: modeId });
  return true;
}
