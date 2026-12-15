// src/components/Header/Header.js
import { createElement } from '@utils/dom';
import { attachHoldFeedback } from '@utils/pressFeedback';
import { createIcon } from '@utils/icon';
import { logger } from '@utils/logger';

// Порог долгого нажатия (мс) для открытия родительских зон.
// Схема кнопок единая: ОТКРЫТИЕ — только удержанием (с кольцевой анимацией),
// ЗАКРЫТИЕ — только быстрым тапом (без анимации).
const HOLD_OPEN_DELAY = { edit: 800, gear: 500 };

export function createHeader({
  isEditing = false,
  isGeneral = false,
  onEditOpen,
  onEditTap,
  onGeneralOpen,
  onGeneralTap,
}) {
  const header = createElement('header', { className: 'app-header' });

  const backBtn = createElement('button', { className: 'back-btn hidden' }, '←');
  header.appendChild(backBtn);

  const modeBarSlot = createElement('div', { className: 'mode-bar' });
  header.appendChild(modeBarSlot);

  // --- «Родительская зона»: карандаш (режим редактирования) + шестерёнка
  // (общие настройки). Единая подложка визуально отделяет их от кнопок режимов.
  const parentZone = createElement('div', { className: 'header-parent-zone' });

  // --- Кнопка режима редактирования (карандаш) ---
  const editBtn = createElement('button', {
    className: 'edit-fab',
    'aria-label': 'Режим редактирования (открыть — удержание, закрыть — нажатие)',
    'data-log': 'edit-button',
    type: 'button',
  });
  if (isEditing) editBtn.classList.add('active');
  editBtn.appendChild(createIcon('edit', { fallback: '✏️', className: 'edit-fab__icon' }));

  // Открытие — удержание с кольцевой анимацией (кольцо-прогресс, звук, вибрация).
  // visualDelay: при быстром тапе (закрытие) отклик не появляется вовсе —
  // кольцо не вспыхивает, звук и вибрация не проигрываются.
  const editHold = attachHoldFeedback(editBtn, {
    delay: HOLD_OPEN_DELAY.edit,
    visualDelay: 150,
    onDone: (e) => {
      e.stopPropagation();
      logger.debug('Edit button long-pressed (open)');
      if (onEditOpen) onEditOpen();
    },
  });

  // Закрытие — тап. «Клик», который браузер присылает после долгого нажатия,
  // подавляется по флагу wasFired: иначе открытие сразу закрывалось бы
  // отпуском пальца (даже если палец удерживался дольше порога).
  // Синтетический клик с клавиатуры (без pointerdown) — считаем открытием.
  let editFromPointer = false;
  editBtn.addEventListener('pointerdown', () => {
    editFromPointer = true;
  });
  editBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (editFromPointer) {
      editFromPointer = false;
      if (editHold.wasFired()) return;
      logger.debug('Edit button tapped (close)');
      if (onEditTap) onEditTap();
    } else {
      logger.debug('Edit button keyboard-activated (open)');
      if (onEditOpen) onEditOpen();
    }
  });
  parentZone.appendChild(editBtn);

  // --- Кнопка общих настроек (шестерёнка) ---
  const settingsBtn = createElement('button', {
    className: 'settings-fab' + (isGeneral ? ' active' : ''),
    'aria-label':
      'Общие настройки (родительский ПИН-код; открыть — удержание, закрыть — нажатие)',
    'data-log': 'general-button',
    type: 'button',
  });
  settingsBtn.appendChild(
    createIcon('general', { fallback: '⚙️', size: 22, className: 'settings-fab__icon' })
  );

  const gearHold = attachHoldFeedback(settingsBtn, {
    delay: HOLD_OPEN_DELAY.gear,
    visualDelay: 150,
    onDone: (e) => {
      e.stopPropagation();
      logger.debug('Gear button long-pressed (open)');
      if (onGeneralOpen) onGeneralOpen();
    },
  });
  let gearFromPointer = false;
  settingsBtn.addEventListener('pointerdown', () => {
    gearFromPointer = true;
  });
  settingsBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (gearFromPointer) {
      gearFromPointer = false;
      if (gearHold.wasFired()) return;
      logger.debug('Gear button tapped (close)');
      if (onGeneralTap) onGeneralTap();
    } else {
      logger.debug('Gear button keyboard-activated (open)');
      if (onGeneralOpen) onGeneralOpen();
    }
  });
  parentZone.appendChild(settingsBtn);

  header.appendChild(parentZone);

  return {
    header,
    modeBarSlot,
    cleanupEditLongPress: editHold.cleanup,
    cleanupGearLongPress: gearHold.cleanup,
  };
}
