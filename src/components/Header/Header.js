// src/components/Header/Header.js
import { createElement } from '@utils/dom';
import { onLongPress } from '@utils/interaction';
import { createIcon } from '@utils/icon';
import { renderProfileIcon } from '@utils/profileIcon';
import { toast } from '@utils/toast';
import { logger } from '@utils/logger';

export function createHeader({
  profile, // ← объект профиля или null
  isEditing = false, // режим редактирования
  onProfileClick,
  onProfileLongPress,
  onEditToggle,
}) {
  const header = createElement('header', { className: 'app-header' });

  const backBtn = createElement('button', { className: 'back-btn hidden' }, '←');
  header.appendChild(backBtn);

  const modeBarSlot = createElement('div', { className: 'mode-bar' });
  header.appendChild(modeBarSlot);

  const profileBtn = createElement('button', {
    className: 'profile-fab',
    'data-log': 'profile-button',
  });

  renderProfileIcon(profileBtn, profile, { isEditing });

  profileBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    logger.debug('Profile button clicked');
    if (onProfileClick) onProfileClick();
  });

  const cleanupLongPress = onLongPress(profileBtn, (e) => {
    e.stopPropagation();
    logger.debug('Profile button long-pressed');
    if (onProfileLongPress) onProfileLongPress();
  });

  // --- Кнопка режима редактирования (справа сверху, долгий тап) ---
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
    if (Date.now() - lastEditLongPressAt < 500) return;
    toast('Удерживайте кнопку, чтобы включить/выключить режим редактирования');
  });
  const cleanupEditLongPress = onLongPress(editBtn, (e) => {
    e.stopPropagation();
    lastEditLongPressAt = Date.now();
    if (navigator.vibrate) navigator.vibrate(50);
    if (onEditToggle) onEditToggle();
  });

  header.appendChild(editBtn);
  header.appendChild(profileBtn);

  return { header, modeBarSlot, cleanupLongPress, cleanupEditLongPress };
}
