// src/app/renderers/appRenderer.js
import { createHeader } from '@components/Header/Header';
import { renderModeBar } from '@components/ModeBar/ModeBar';
import { createMainArea } from '@components/MainArea/MainArea';
import { getState, setState } from '@state/store';
import { renderContent } from './contentRenderer';
import { changeMode } from '@state/modeGuard';
import { ensureActiveProfile } from '@app/helpers/profileHelpers';
import { createEditHandlers } from '@app/handlers/profileHandlers';
import { requestEditAccess } from '@components/ParentAccess/parentAccessModal';
import { isParentAuthenticated } from '@state/parentSession';
import { toast } from '@utils/toast';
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

  const editHandlers = createEditHandlers();

  // Кнопка-шестерёнка в шапке: ОТКРЫТИЕ — только удержанием (под родительским
  // ПИН-кодом), ЗАКРЫТИЕ — только тапом. После успешного ввода ПИН открывается
  // «родительская сессия»: пока открыты настройки или режим редактирования,
  // переключение между ними не спрашивает ПИН повторно; когда закрыты оба —
  // сессия отзывается (см. sync.js) и следующее открытие снова требует ПИН.
  let awaitingGeneralAccess = false;
  const handleGeneralOpen = async () => {
    const state = getState();
    // Уже открыты — закрытие выполняется тапом, удержание игнорируем
    if (state.currentMode === 'general') return;

    if (!isParentAuthenticated()) {
      if (awaitingGeneralAccess) return;
      awaitingGeneralAccess = true;
      let allowed = false;
      try {
        allowed = await requestEditAccess({ title: 'Общие настройки' });
      } catch (e) {
        logger.error('parentAccess request error:', e);
      } finally {
        awaitingGeneralAccess = false;
      }
      if (!allowed) return;
    }
    // Намеренно через setState (не changeMode): родителя с ПИН-доступом
    // не должна блокировать закреплённая булавкой категория.
    setState({ currentMode: 'general' });
  };

  const handleGeneralTap = () => {
    const state = getState();
    if (state.currentMode !== 'general') {
      toast('Удерживайте кнопку, чтобы открыть общие настройки');
      return;
    }
    // Выход из настроек. Если режим редактирования тоже закрыт, сессия
    // отзовётся подпиской стора (sync.js) — следующий вход снова по ПИН.
    setState({ currentMode: 'say' });
  };

  const { header, modeBarSlot } = createHeader({
    isEditing: state.editingMode,
    isGeneral: state.currentMode === 'general',
    onEditOpen: editHandlers.open,
    onEditTap: editHandlers.tap,
    onGeneralOpen: handleGeneralOpen,
    onGeneralTap: handleGeneralTap,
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
