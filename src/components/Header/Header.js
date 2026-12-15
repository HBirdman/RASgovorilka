// src/components/Header/Header.js
import { createElement } from '@utils/dom';
import { attachHoldFeedback } from '@utils/pressFeedback';
import { createIcon } from '@utils/icon';
import { logger } from '@utils/logger';

// Порог долгого нажатия (мс) для открытия родительских зон: единый
// для карандаша и шестерёнки — обе кнопки реагируют на удержание
// одинаково долго.
// Схема кнопок единая: ОТКРЫТИЕ — только удержанием (с кольцевой анимацией),
// ЗАКРЫТИЕ — нажатием по уже открытой зоне: и коротким тапом, и зажатием —
// при зажатии анимации нет вовсе, закрытие срабатывает при отпускании кнопки.
const HOLD_OPEN_DELAY = 800;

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
  // visualDelay: при быстром тапе отклик не появляется вовсе — кольцо не вспыхивает.
  // enabled: когда режим уже открыт (карандаш подсвечен), удержание не запускается —
  // ни кольца, ни звука, ни вибрации; закрытие срабатывает при отпускании кнопки.
  const editHold = attachHoldFeedback(editBtn, {
    delay: HOLD_OPEN_DELAY,
    visualDelay: 150,
    enabled: () => !editBtn.classList.contains('active'),
    onDone: (e) => {
      e.stopPropagation();
      logger.debug('Edit button long-pressed (open)');
      if (onEditOpen) onEditOpen();
    },
  });

  // Закрытие — нажатие по открытой зоне (тап или зажатие с отпусканием).
  // «Клик», который браузер присылает после долгого нажатия-ОТКРЫТИЯ, подавляется
  // по флагу wasFired: иначе открытие сразу закрывалось бы отпуском пальца.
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

  // enabled: когда «Общие настройки» уже открыты (шестерёнка подсвечена),
  // удержание не запускается — ни кольца, ни звука, ни вибрации; закрытие
  // срабатывает при отпускании кнопки.
  const gearHold = attachHoldFeedback(settingsBtn, {
    delay: HOLD_OPEN_DELAY,
    visualDelay: 150,
    enabled: () => !settingsBtn.classList.contains('active'),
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
