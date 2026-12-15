// src/components/Header/Header.js
import { createElement } from '@utils/dom';
import { attachHoldFeedback } from '@utils/pressFeedback';
import { createIcon } from '@utils/icon';
import { toast } from '@utils/toast';
import { logger } from '@utils/logger';

export function createHeader({ isEditing = false, onEditToggle, onGeneral, isGeneral = false }) {
  const header = createElement('header', { className: 'app-header' });

  const backBtn = createElement('button', { className: 'back-btn hidden' }, '←');
  header.appendChild(backBtn);

  const modeBarSlot = createElement('div', { className: 'mode-bar' });
  header.appendChild(modeBarSlot);

  // --- Кнопка режима редактирования (справа, долгий тап) ---
  const editBtn = createElement('button', {
    className: 'edit-fab',
    'aria-label': 'Режим редактирования (удерживать)',
    'data-log': 'edit-button',
    type: 'button',
  });
  if (isEditing) editBtn.classList.add('active');
  editBtn.appendChild(createIcon('edit', { fallback: '✏️', className: 'edit-fab__icon' }));

  // Подавляем «клик», который браузер присылает после долгого тапа
  let lastEditLongPressAt = 0;
  editBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    logger.debug('Edit button short-pressed');
    if (Date.now() - lastEditLongPressAt < 500) return;
    toast('Удерживайте кнопку, чтобы включить/выключить режим редактирования');
  });
  const editHold = attachHoldFeedback(editBtn, {
    delay: 800,
    onDone: (e) => {
      e.stopPropagation();
      logger.debug('Edit button long-pressed');
      lastEditLongPressAt = Date.now();
      if (onEditToggle) onEditToggle();
    },
  });

  // --- «Родительская зона»: карандаш (режим редактирования) + шестерёнка
  // (общие настройки). Единая подложка визуально отделяет их от кнопок режимов.
  const parentZone = createElement('div', { className: 'header-parent-zone' });
  parentZone.appendChild(editBtn);

  const settingsBtn = createElement('button', {
    className: 'settings-fab' + (isGeneral ? ' active' : ''),
    'aria-label': 'Общие настройки (нужен родительский ПИН-код)',
    'data-log': 'general-button',
    type: 'button',
  });
  settingsBtn.appendChild(
    createIcon('general', { fallback: '⚙️', size: 22, className: 'settings-fab__icon' })
  );
  settingsBtn.addEventListener('click', () => {
    if (onGeneral) onGeneral();
  });
  parentZone.appendChild(settingsBtn);

  header.appendChild(parentZone);

  return { header, modeBarSlot, cleanupEditLongPress: editHold.cleanup };
}
