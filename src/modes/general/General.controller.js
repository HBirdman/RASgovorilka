// src/modes/general/General.controller.js
import { getState, setState } from '@state/store';
import { savePersistentState } from '@state/actions';
import { toast } from '@utils/toast';
import { confirm } from '@utils/dialog';
import { saveProfile } from '@storage/appStorage';
import { markForReset } from '@storage/db';
import { renderModeBar } from '@components/ModeBar/ModeBar';
import { changeMode } from '@state/modeGuard';
import { openExportDialog } from './components/ExportDialog';
import { applyAutoInflectToAllCards } from '@utils/inflect';
import { logger } from '@utils/logger';
import { syncFullscreenState } from '@utils/fullscreen';
import { applyUISize } from '@utils/uiSize';
import { checkForUpdate, applyUpdate } from '@services/pwa/updateService';

function updateModeBar() {
  const container = document.querySelector('.mode-bar');
  if (!container) {
    console.warn('updateModeBar: контейнер .mode-bar не найден');
    return;
  }
  const state = getState();
  renderModeBar(
    container,
    state.currentMode,
    (modeId) => {
      // Закреплённая категория блокирует переключение режимов
      changeMode(modeId);
    },
    state.editingMode,
    state.hiddenModes || [],
    state.modeOrder || []
  );
}

export function toggleFullscreen(enabled) {
  if (enabled) {
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
  saveSetting('fullscreen', enabled);
  // Синхронизируем менеджер fullscreen: если включили — поставит обработчик,
  // если выключили — снимет.
  syncFullscreenState();
}

export function saveSetting(key, value) {
  const state = getState();
  const globalSettings = { ...state.globalSettings, [key]: value };
  setState({ globalSettings });
  savePersistentState();
  toast('Настройка сохранена');
}

/**
 * Сохраняет позицию панели предложения ('top' | 'bottom') и триггерит перерисовку.
 */
export function saveSentenceBarPosition(position) {
  if (position !== 'top' && position !== 'bottom') return;
  const state = getState();
  const globalSettings = { ...state.globalSettings, sentenceBarPosition: position };
  setState({ globalSettings });
  savePersistentState();
  toast('Настройка интерфейса сохранена');
  setState({ profiles: [...state.profiles] });
}

/**
 * Сохраняет размер интерфейса и применяет его.
 * @param {'small'|'medium'|'large'} size
 */
export function saveUISize(size) {
  if (!['small', 'medium', 'large'].includes(size)) return;
  const state = getState();
  const globalSettings = { ...state.globalSettings, uiSize: size };
  setState({ globalSettings });
  savePersistentState();
  applyUISize(size);
  toast('Размер интерфейса сохранён');
}

/**
 * Переключает автосклонение.
 */
export async function toggleAutoInflect(newValue) {
  const state = getState();
  const globalSettings = { ...state.globalSettings, autoInflect: newValue };
  setState({ globalSettings });

  if (newValue === true) {
    const profile = state.profiles.find((p) => p.id === state.currentProfileId);
    if (!profile) {
      logger.warn('toggleAutoInflect: активный профиль не найден');
      toast('Автосклонение включено');
    } else {
      try {
        const { totalFilled, cardsProcessed } = applyAutoInflectToAllCards(profile);

        if (totalFilled > 0) {
          const updatedProfiles = state.profiles.map((p) => (p.id === profile.id ? profile : p));
          setState({ profiles: updatedProfiles });
          await saveProfile(profile);
          toast(
            `Автосклонение включено: заполнено ${totalFilled} форм в ${cardsProcessed} карточках`
          );
        } else {
          toast('Автосклонение включено');
        }
      } catch (err) {
        logger.error('toggleAutoInflect: ошибка при заполнении форм:', err);
        toast('Автосклонение включено (ошибка при заполнении)', 'error');
      }
    }
  } else {
    toast('Автосклонение выключено');
  }

  await savePersistentState();
}

export function saveVoiceSettings(voiceSettings) {
  const state = getState();
  const globalSettings = { ...state.globalSettings, voiceSettings };
  setState({ globalSettings });
  savePersistentState();
  toast('Настройки голоса сохранены');
}

export function saveModeOrder(newOrder) {
  const state = getState();
  const modeOrder = newOrder.map((m) => m.id);

  setState({ modeOrder });

  const profile = state.profiles.find((p) => p.id === state.currentProfileId);
  if (profile) {
    profile.modeOrder = modeOrder;
    saveProfile(profile);
  }

  savePersistentState();
  toast('Порядок режимов обновлён');
  setTimeout(updateModeBar, 0);
}

export function toggleModeVisibility(modeId, visible) {
  const state = getState();
  const hiddenModes = state.hiddenModes || [];
  let newHidden;
  if (visible) {
    newHidden = hiddenModes.filter((id) => id !== modeId);
  } else {
    newHidden = hiddenModes.includes(modeId) ? hiddenModes : [...hiddenModes, modeId];
  }

  setState({ hiddenModes: newHidden });

  const profile = state.profiles.find((p) => p.id === state.currentProfileId);
  if (profile) {
    profile.hiddenModes = newHidden;
    saveProfile(profile);
  }

  savePersistentState();
  toast('Видимость режима обновлена');
  setTimeout(updateModeBar, 0);
}

export async function resetAllData() {
  const ok = await confirm(
    'Вы уверены, что хотите сбросить все данные? Это действие необратимо.',
    'Сброс данных'
  );
  if (!ok) return;

  try {
    markForReset();
    toast('Данные будут сброшены. Перезагрузка…');
    setTimeout(() => location.reload(), 600);
  } catch (e) {
    logger.error('resetAllData error:', e);
    toast('Ошибка при сбросе данных', 'error');
  }
}

export function exportData() {
  openExportDialog(async (selectedKeys, selectedCategoryIds) => {
    const { exportToZip } = await import('@services/backup/export');
    exportToZip(selectedKeys, selectedCategoryIds);
  });
}

export function importData() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.rasbackup';
  input.onchange = async (e) => {
    const file = e.target.files[0];
    if (file) {
      const { importFromZip } = await import('@services/backup/import');
      await importFromZip(file);
    }
    input.remove();
  };
  input.click();
}

/**
 * Проверка обновлений PWA (кнопка «Проверить обновление» на экране настроек).
 * Возможные статусы от updateService.checkForUpdate: update-available /
 * up-to-date / offline / no-sw / error.
 */
export async function checkForAppUpdate() {
  toast('Проверяем обновления…', 'info', 1500);

  const result = await checkForUpdate();
  logger.debug('Update check result:', result);

  switch (result.status) {
    case 'update-available':
      toast('Обновление найдено. Применяем…', 'success');
      setTimeout(() => applyUpdate(), 800);
      break;
    case 'up-to-date':
      toast('У вас последняя версия', 'success');
      break;
    case 'offline':
      toast('Нет подключения к интернету', 'error');
      break;
    case 'no-sw':
      toast('Обновление недоступно в этом режиме', 'info');
      break;
    case 'error':
    default:
      toast('Ошибка при проверке обновлений', 'error');
      break;
  }
}
