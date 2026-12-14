// src/app/handlers/profileHandlers.js
import { getState, setState } from '@state/store';
import { renderApp } from '@app/renderers/appRenderer';
import { requestEditAccess } from '@components/ParentAccess/parentAccessModal';
import { toast } from '@utils/toast';
import { logger } from '@utils/logger';

/**
 * Создаёт обработчик долгого тапа по кнопке режима редактирования в шапке:
 * переключает режим редактирования, НЕ выходя из текущего режима
 * (карточки и профили редактируются прямо в текущем режиме).
 * Вход в режим защищён родительским паролем (3 неверные попытки → кулдаун 1 минута).
 * @returns {Function}
 */
export function createEditToggleHandler() {
  // Защита от повторных долго-тапов, пока висит запрос пароля
  let awaitingAccess = false;

  return async function handleEditToggle() {
    const state = getState();

    if (!state.editingMode) {
      if (awaitingAccess) return;
      awaitingAccess = true;
      let allowed = false;
      try {
        allowed = await requestEditAccess();
      } catch (e) {
        logger.error('parentAccess request error:', e);
      } finally {
        awaitingAccess = false;
      }
      if (!allowed) {
        logger.info('Editing mode access denied');
        return;
      }
    }

    const next = !getState().editingMode;
    logger.info(next ? 'Enabling editing mode' : 'Disabling editing mode');
    setState({ editingMode: next });
    toast(next ? 'Режим редактирования включён' : 'Режим редактирования выключен');
    renderApp();
  };
}