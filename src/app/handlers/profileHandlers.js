// src/app/handlers/profileHandlers.js
import { getState, setState } from '@state/store';
import { renderApp } from '@app/renderers/appRenderer';
import { requestEditAccess } from '@components/ParentAccess/parentAccessModal';
import { isParentAuthenticated } from '@state/parentSession';
import { toast } from '@utils/toast';
import { logger } from '@utils/logger';

/**
 * Создаёт обработчик долгого тапа по кнопке режима редактирования в шапке:
 * переключает режим редактирования, НЕ выходя из текущего режима
 * (карточки и профили редактируются прямо в текущем режиме).
 * Исключение — режим «Общие настройки»: там карандаш сразу выводит
 * на страницу «Сказать» во включённом режиме редактирования.
 * Вход в режим защищён родительским ПИН-кодом (3 неверные попытки → кулдаун
 * 1 минута). После успешного ввода открывается «родительская сессия»:
 * карандаш и шестерёнка переключаются свободно, без повторного ПИН.
 * @returns {Function}
 */
export function createEditToggleHandler() {
  // Защита от повторных долго-тапов, пока висит запрос пароля
  let awaitingAccess = false;

  return async function handleEditToggle() {
    const state = getState();

    // Внутри «Общих настроек» карандаш выходит из настроек:
    // сразу на страницу «Сказать» во включённом режиме редактирования.
    // Родитель уже аутентифицирован (в настройки он попал по ПИН),
    // поэтому запрос ПИН не повторяем.
    if (state.currentMode === 'general') {
      setState({ currentMode: 'say', editingMode: true });
      toast('Режим редактирования включён');
      renderApp();
      return;
    }

    if (!state.editingMode) {
      if (!isParentAuthenticated()) {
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

      setState({ editingMode: true });
      toast('Режим редактирования включён');
      renderApp();
      return;
    }

    // Режим редактирования уже включён — долгое нажатие выключает его
    setState({ editingMode: false });
    toast('Режим редактирования выключен');
    renderApp();
  };
}
