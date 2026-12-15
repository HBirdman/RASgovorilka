// src/app/renderers/appRenderer.js
import { createHeader } from '@components/Header/Header';
import { renderModeBar } from '@components/ModeBar/ModeBar';
import { createMainArea } from '@components/MainArea/MainArea';
import { getState } from '@state/store';
import { renderContent } from './contentRenderer';
import { changeMode } from '@state/modeGuard';
import { ensureActiveProfile } from '@app/helpers/profileHelpers';
import {
  createEditToggleHandler,
} from '@app/handlers/profileHandlers';
import { requestEditAccess } from '@components/ParentAccess/parentAccessModal';
import { isParentAuthenticated } from '@state/parentSession';
import { logger } from '@utils/logger';

/**
 * Основная функция рендера приложения
 * @returns {Object} { modeBarSlot, mainArea }
 */
export function renderApp() {
  logger.debug('🔄 Rendering App');
  const app = document.getElementById('app');
  app.innerHTML = '';

  const state = getState();

  // Убеждаемся, что активный профиль существует
  const activeProfile = ensureActiveProfile(state);
  if (!activeProfile) {
    // Если профилей нет – выходим (это не должно произойти, т.к. loadInitialState создаёт дефолтный)
    logger.error('Нет ни одного профиля! Приложение не может работать.');
    app.innerHTML =
      '<div style="padding:20px;text-align:center;">Ошибка: нет профилей. Перезагрузите приложение.</div>';
    return;
  }

  const handleEditToggle = createEditToggleHandler();

  // Кнопка-шестерёнка в шапке: общие настройки под родительским ПИН-кодом.
  // После успешного ввода ПИН открывается «родительская сессия» — дальше
  // шестерёнка и карандаш переключаются свободно, без повторного ПИН.
  // Внутри настроек тап или долгое нажатие по шестерёнке выходе из них
  // (возврат в «Сказать»). После переключения режима подписка стора сама
  // перерисует панель режимов и контент (см. sync.js).
  const handleGeneral = async () => {
    const state = getState();

    // Уже в «Общих» — тап/удержание шестерёнки выходят из настроек
    if (state.currentMode === 'general') {
      changeMode('say');
      return;
    }

    if (!isParentAuthenticated()) {
      let allowed = false;
      try {
        allowed = await requestEditAccess({ title: 'Общие настройки' });
      } catch (e) {
        logger.error('parentAccess request error:', e);
      }
      if (!allowed) return;
    }
    changeMode('general');
  };

  const { header, modeBarSlot } = createHeader({
    isEditing: state.editingMode,
    isGeneral: state.currentMode === 'general',
    onEditToggle: handleEditToggle,
    onGeneral: handleGeneral,
  });
  app.appendChild(header);

  // Создаём основную область
  const mainArea = createMainArea();
  app.appendChild(mainArea);

  // Рендерим панель режимов
  renderModeBar(
    modeBarSlot,
    state.currentMode,
    (modeId) => {
      // Закреплённая категория блокирует переключение режимов
      if (!changeMode(modeId)) return;
      logger.info(`Mode selected: ${modeId}`);
      renderContent(mainArea, modeId);
    },
    state.editingMode,
    state.hiddenModes || [],
    state.modeOrder || []
  );

  // Рендерим контент текущего режима
  renderContent(mainArea, state.currentMode);

  logger.debug('✅ App rendered');
  return { modeBarSlot, mainArea };
}
