// src/app/handlers/profileHandlers.js
import { getState, setState } from '@state/store';
import { renderApp } from '@app/renderers/appRenderer';
import { requestEditAccess } from '@components/ParentAccess/parentAccessModal';
import { isParentAuthenticated } from '@state/parentSession';
import { toast } from '@utils/toast';
import { logger } from '@utils/logger';

/**
 * Обработчики кнопки режима редактирования (карандаш) в шапке:
 * - open() — удержание: включить режим редактирования. Вход защищён
 *   родительским ПИН-кодом (3 неверные попытки → кулдаун 1 минута),
 *   если родительская сессия ещё не открыта. Внутри «Общих настроек»
 *   карандаш переключается на страницу «Сказать» с включённым режимом
 *   редактирования — ПИН не повторяется (родитель уже аутентифицирован).
 * - tap() — нажатие: выключить режим редактирования (закрытие).
 * Сессия отзывается, когда закрыты И настройки, И редактирование
 * (см. подписку стора в sync.js), поэтому следующее открытие снова
 * запрашивает ПИН-код.
 * @returns {{ open: Function, tap: Function }}
 */
export function createEditHandlers() {
  // Защита от повторных долго-тапов, пока висит запрос пароля
  let awaitingAccess = false;

  const open = async () => {
    const state = getState();

    // Внутри «Общих настроек» карандаш выходит из настроек:
    // сразу на страницу «Сказать» во включённом режиме редактирования.
    // setState намеренно обходит защиту закреплённой категории:
    // у родителя есть доступ по ПИН-коду.
    if (state.currentMode === 'general') {
      setState({ currentMode: 'say', editingMode: true });
      toast('Режим редактирования включён');
      renderApp();
      return;
    }

    // Уже включён — закрытие выполняется тапом, удержание игнорируем
    if (state.editingMode) return;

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
  };

  const tap = () => {
    const state = getState();
    if (!state.editingMode) {
      toast('Удерживайте кнопку, чтобы включить режим редактирования');
      return;
    }
    setState({ editingMode: false });
    toast('Режим редактирования выключен');
    renderApp();
  };

  return { open, tap };
}
