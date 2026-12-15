// src/app/sync.js
import { subscribe } from '@state/store';
import { renderModeBar } from '@components/ModeBar/ModeBar';
import { renderContent } from './render';
import { renderProfileIcon } from '@utils/profileIcon';
import { getActiveProfile } from '@state/actions';
import { changeMode } from '@state/modeGuard';
import { setParentAuthenticated } from '@state/parentSession';
import { logger } from '@utils/logger';

let modeBarSlot = null;
let mainArea = null;

export function setContainers(mbs, ma) {
  modeBarSlot = mbs;
  mainArea = ma;
}

export function subscribeToStore() {
  subscribe((changed, newState) => {
    if (modeBarSlot && !document.contains(modeBarSlot)) {
      const newModeBar = document.querySelector('.mode-bar');
      if (newModeBar) {
        modeBarSlot = newModeBar;
        logger.debug('modeBarSlot обновлён');
      } else {
        logger.warn('modeBarSlot не найден в DOM');
        return;
      }
    }

    if (mainArea && !document.contains(mainArea)) {
      const newMainArea = document.querySelector('.main-area');
      if (newMainArea) {
        mainArea = newMainArea;
        logger.debug('mainArea обновлён');
      } else {
        logger.warn('mainArea не найден в DOM');
        return;
      }
    }

    // Отзыв «родительской сессии»: когда закрыты И «Общие настройки», И режим
    // редактирования, доступ отзывается — следующее открытие снова запрашивает
    // ПИН-код (детское устройство может достаться ребёнку). Пока открыт хоть
    // один из них, переключение между настройками и редактированием не
    // спрашивает ПИН повторно.
    if (
      (changed.currentMode !== undefined || changed.editingMode !== undefined) &&
      newState.currentMode !== 'general' &&
      !newState.editingMode
    ) {
      setParentAuthenticated(false);
    }

    // Обновление иконки профиля в шапке. Зелёный фон режима редактирования
    // не должен просвечивать в «Общих настройках»: экран настроек всегда
    // на светлом фоне, независимо от того, был ли открыт режим редактирования.
    if (
      changed.editingMode !== undefined ||
      changed.currentMode !== undefined ||
      changed.currentProfileId !== undefined ||
      changed.profiles !== undefined
    ) {
      const showEditing = newState.editingMode && newState.currentMode !== 'general';
      document.body.classList.toggle('editing-mode', showEditing);
      const profileBtn = document.querySelector('.profile-fab');
      if (profileBtn) {
        renderProfileIcon(profileBtn, getActiveProfile(), {
          isEditing: showEditing,
        });
      }
    }

    if (
      changed.currentMode !== undefined ||
      changed.editingMode !== undefined ||
      changed.modeOrder !== undefined ||
      changed.hiddenModes !== undefined
    ) {
      if (modeBarSlot && document.contains(modeBarSlot)) {
        renderModeBar(
          modeBarSlot,
          newState.currentMode,
          (modeId) => changeMode(modeId),
          newState.editingMode,
          newState.hiddenModes || [],
          newState.modeOrder || []
        );
      }

      if (changed.currentMode !== undefined) {
        // Шестерёнка в шапке подсвечивается, когда открыт режим «Общие»
        const genBtn = document.querySelector('.settings-fab');
        if (genBtn) {
          genBtn.classList.toggle('active', newState.currentMode === 'general');
        }
        if (mainArea && document.contains(mainArea)) {
          renderContent(mainArea, newState.currentMode);
        }
      }
    }
  });
}
