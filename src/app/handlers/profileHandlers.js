// src/app/handlers/profileHandlers.js
import { getState, setState } from '@state/store';
import { renderApp } from '@app/renderers/appRenderer';
import { toast } from '@utils/toast';
import { logger } from '@utils/logger';

/**
 * Создаёт обработчик долгого тапа по кнопке режима редактирования в шапке:
 * переключает режим редактирования, НЕ выходя из текущего режима
 * (карточки и профили редактируются прямо в текущем режиме).
 * @returns {Function}
 */
export function createEditToggleHandler() {
  return function handleEditToggle() {
    const state = getState();
    const next = !state.editingMode;
    logger.info(next ? 'Enabling editing mode' : 'Disabling editing mode');
    setState({ editingMode: next });
    toast(next ? 'Режим редактирования включён' : 'Режим редактирования выключен');
    renderApp();
  };
}
