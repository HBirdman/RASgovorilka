// src/modes/general/General.view.js
// «Общие настройки» — один прокручиваемый экран из блоков
// (Интерфейс / Голос / Режимы / Поведение / Данные / О приложении).
// Все элементы управления — встроенные (сегмент-переключатели, тумблеры,
// слайдеры): без вложенных модалок и плиток-хабов. Изменения сохраняются
// сразу (тост «Настройка сохранена»), отдельная кнопка «Сохранить» не нужна.
import { renderMainLayout } from '@components/common/Layout/MainLayout';
import { createElement, clear, on } from '@utils/dom';
import { createIcon } from '@utils/icon';
import { getState } from '@state/store';
import { MODES } from '@config/modes';
import { ModeOrderList } from '@components/common/Settings/ModeOrderList';
import { openPrintView } from '@components/print/PrintView';
import { speak } from '@utils/speech';
import { logger } from '@utils/logger';
import { openAboutModal } from './components/AboutModal';
import {
  toggleFullscreen,
  toggleAutoInflect,
  saveSetting,
  saveSentenceBarPosition,
  saveUISize,
  saveVoiceSettings,
  saveModeOrder,
  toggleModeVisibility,
  exportData,
  importData,
  resetAllData,
  checkForAppUpdate,
} from './General.controller';

const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '0.0.0';

// ---------- мелкие конструкторы ----------

function createBlock({ id, iconName, emoji, title }) {
  const block = createElement('section', { className: 'gen-block', 'data-id': id });
  const head = createElement('div', { className: 'gen-block__title' });
  head.appendChild(createIcon(iconName, { fallback: emoji, size: 22 }));
  head.appendChild(createElement('span', {}, title));
  block.appendChild(head);
  return block;
}

function createRow(labelText) {
  const row = createElement('div', { className: 'gen-row' });
  row.appendChild(createElement('div', { className: 'gen-row__label' }, labelText));
  return row;
}

function createHint(text) {
  return createElement('div', { className: 'gen-hint' }, text);
}

/** Сегмент-переключатель: набор кнопок-вариантов, одна активна. */
function createSegmented(options, currentValue, onPick) {
  const seg = createElement('div', { className: 'gen-seg' });
  let current = currentValue;
  const buttons = options.map((opt) => {
    const btn = createElement(
      'button',
      {
        type: 'button',
        className: 'gen-seg__btn' + (opt.value === current ? ' active' : ''),
        'data-value': opt.value,
      },
      opt.text
    );
    on(btn, 'click', () => {
      if (opt.value === current) return;
      current = opt.value;
      buttons.forEach((b) => b.classList.toggle('active', b.dataset.value === current));
      onPick(current);
    });
    return btn;
  });
  buttons.forEach((b) => seg.appendChild(b));
  return seg;
}

/** Тумблер (чекбокс в оформлении .toggle-switch). */
function createToggle(checked, onChange) {
  const wrap = createElement('label', { className: 'toggle-switch' });
  const input = createElement('input', { type: 'checkbox', checked });
  const slider = createElement('span', { className: 'slider' });
  on(input, 'change', () => onChange(input.checked));
  wrap.appendChild(input);
  wrap.appendChild(slider);
  return wrap;
}

/** Строка слайдера голоса: подпись + ползунок + текущее значение. */
function createVoiceSlider({ id, label, min, max, step, value }) {
  const row = createElement('div', { className: 'voice-slider-row' });
  const labelEl = createElement('label', { for: id, className: 'voice-slider-label' }, label);
  const input = createElement('input', {
    type: 'range',
    id,
    name: id,
    min: String(min),
    max: String(max),
    step: String(step),
    value: String(value),
  });
  const valueEl = createElement('span', { className: 'voice-slider-value' }, String(value));
  input.addEventListener('input', () => {
    valueEl.textContent = input.value;
  });
  row.appendChild(labelEl);
  row.appendChild(input);
  row.appendChild(valueEl);
  return { row, input };
}

function createActionButton(text, className, onClick) {
  const btn = createElement('button', { type: 'button', className }, text);
  on(btn, 'click', onClick);
  return btn;
}

// ---------- рендер экрана ----------

export function renderGeneral(container) {
  logger.debug('🔄 Rendering General settings (single screen)');

  if (typeof container._modeCleanup === 'function') {
    container._modeCleanup();
    container._modeCleanup = null;
  }

  const state = getState();
  const globalSettings = state.globalSettings || {};
  const voiceSettings = globalSettings.voiceSettings || {};

  const screen = createElement('div', { className: 'gen-screen' });

  // ===== Блок «Интерфейс» =====
  const uiBlock = createBlock({
    id: 'interface',
    iconName: 'modes-set',
    emoji: '🎨',
    title: 'Интерфейс',
  });

  const sizeRow = createRow('Размер интерфейса');
  sizeRow.appendChild(
    createSegmented(
      [
        { value: 'small', text: 'Мелкий' },
        { value: 'medium', text: 'Средний' },
        { value: 'large', text: 'Крупный' },
      ],
      globalSettings.uiSize || 'large',
      (size) => saveUISize(size)
    )
  );
  uiBlock.appendChild(sizeRow);

  const barRow = createRow('Панель предложения');
  barRow.appendChild(
    createSegmented(
      [
        { value: 'bottom', text: 'Внизу' },
        { value: 'top', text: 'Вверху' },
      ],
      globalSettings.sentenceBarPosition || 'top',
      (position) => saveSentenceBarPosition(position)
    )
  );
  uiBlock.appendChild(barRow);
  uiBlock.appendChild(
    createHint('«Вверху» — ребёнок не заденет системный жест снизу экрана и не свернёт приложение.')
  );

  const imagesRow = createRow('Показывать картинки категорий');
  imagesRow.appendChild(
    createToggle(globalSettings.categoriesShowImages !== false, (checked) =>
      saveSetting('categoriesShowImages', checked)
    )
  );
  uiBlock.appendChild(imagesRow);

  screen.appendChild(uiBlock);

  // ===== Блок «Голос» =====
  const voiceBlock = createBlock({
    id: 'voice',
    iconName: 'voice-set',
    emoji: '🔊',
    title: 'Голос',
  });

  const slidersWrap = createElement('div', { className: 'voice-settings' });
  const rateSlider = createVoiceSlider({
    id: 'gen-voice-rate',
    label: 'Скорость',
    min: 0.5,
    max: 2.0,
    step: 0.1,
    value: voiceSettings.rate ?? 1,
  });
  const pitchSlider = createVoiceSlider({
    id: 'gen-voice-pitch',
    label: 'Тональность',
    min: 0.5,
    max: 2.0,
    step: 0.1,
    value: voiceSettings.pitch ?? 1,
  });
  const volumeSlider = createVoiceSlider({
    id: 'gen-voice-volume',
    label: 'Громкость',
    min: 0,
    max: 1,
    step: 0.05,
    value: voiceSettings.volume ?? 1,
  });
  slidersWrap.appendChild(rateSlider.row);
  slidersWrap.appendChild(pitchSlider.row);
  slidersWrap.appendChild(volumeSlider.row);

  // Сохраняем при отпускании ползунка (событие change), а не на каждое
  // движение (input) — иначе на каждый пиксель прилетал бы тост.
  // Прочие поля (voiceURI, slideDelay) сохраняем как есть.
  const saveVoiceFromSliders = () => {
    saveVoiceSettings({
      ...voiceSettings,
      rate: parseFloat(rateSlider.input.value),
      pitch: parseFloat(pitchSlider.input.value),
      volume: parseFloat(volumeSlider.input.value),
    });
  };
  rateSlider.input.addEventListener('change', saveVoiceFromSliders);
  pitchSlider.input.addEventListener('change', saveVoiceFromSliders);
  volumeSlider.input.addEventListener('change', saveVoiceFromSliders);

  voiceBlock.appendChild(slidersWrap);

  const testRow = createElement('div', { className: 'voice-test-row' });
  const testBtn = createElement('button', {
    type: 'button',
    className: 'voice-test-btn',
    'aria-label': 'Проверить голос',
  });
  testBtn.appendChild(createIcon('say-small', { fallback: '🔊', className: 'voice-test-btn__icon' }));
  testBtn.appendChild(createElement('span', {}, 'Проверить'));
  testBtn.addEventListener('click', () => {
    speak(
      'Раз — два. Проверка связи.',
      parseFloat(rateSlider.input.value),
      parseFloat(pitchSlider.input.value),
      parseFloat(volumeSlider.input.value),
      ''
    );
    logger.debug('Test speech played');
  });
  testRow.appendChild(testBtn);
  voiceBlock.appendChild(testRow);

  screen.appendChild(voiceBlock);

  // ===== Блок «Режимы» =====
  const modesBlock = createBlock({
    id: 'modes',
    iconName: 'modes',
    emoji: '📋',
    title: 'Режимы',
  });
  modesBlock.appendChild(
    createHint('Перетащите режим, чтобы изменить порядок; тумблер скрывает/показывает его кнопку.')
  );
  const modesHost = createElement('div', { className: 'gen-modes-host' });
  modesBlock.appendChild(modesHost);
  screen.appendChild(modesBlock);

  let modesCleanup = null;

  function renderModesList() {
    if (modesCleanup) {
      modesCleanup();
      modesCleanup = null;
    }
    clear(modesHost);

    const st = getState();
    const hiddenModes = st.hiddenModes || [];
    const modeOrder = st.modeOrder || MODES.map((m) => m.id);

    const allModes = MODES.map((m) => ({
      ...m,
      visible: !hiddenModes.includes(m.id),
    }));
    const sortedModes = [...allModes].sort((a, b) => {
      const ia = modeOrder.indexOf(a.id);
      const ib = modeOrder.indexOf(b.id);
      return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    });

    const { element, cleanup } = ModeOrderList({
      modes: sortedModes,
      onReorder: (newOrder) => {
        saveModeOrder(newOrder);
        renderModesList();
      },
      onToggleVisibility: (id, visible) => {
        toggleModeVisibility(id, visible);
        renderModesList();
      },
    });

    modesCleanup = cleanup;
    modesHost.appendChild(element);
  }
  renderModesList();

  // ===== Блок «Поведение» =====
  const behaviorBlock = createBlock({
    id: 'behavior',
    iconName: 'auto-inflect',
    emoji: '📖',
    title: 'Поведение',
  });

  const inflectRow = createRow('Автосклонение слов');
  inflectRow.appendChild(
    createToggle(globalSettings.autoInflect !== false, async (checked) => {
      await toggleAutoInflect(checked);
    })
  );
  behaviorBlock.appendChild(inflectRow);

  const fullscreenRow = createRow('Полноэкранный режим');
  fullscreenRow.appendChild(
    createToggle(!!globalSettings.fullscreen, (checked) => toggleFullscreen(checked))
  );
  behaviorBlock.appendChild(fullscreenRow);

  screen.appendChild(behaviorBlock);

  // ===== Блок «Данные» =====
  const dataBlock = createBlock({
    id: 'data',
    iconName: 'data',
    emoji: '💾',
    title: 'Данные',
  });

  const actions = createElement('div', { className: 'gen-actions' });
  actions.appendChild(createActionButton('Импорт', 'btn btn-secondary', importData));
  actions.appendChild(createActionButton('Экспорт', 'btn btn-secondary', exportData));
  actions.appendChild(createActionButton('Печать', 'btn btn-secondary', openPrintView));
  actions.appendChild(createActionButton('Проверить обновление', 'btn btn-secondary', checkForAppUpdate));
  actions.appendChild(createActionButton('Сбросить все данные', 'btn btn-danger', resetAllData));
  dataBlock.appendChild(actions);
  dataBlock.appendChild(createHint('Экспорт/импорт — файл .rasbackup со всеми карточками и настройками.'));

  screen.appendChild(dataBlock);

  // ===== Блок «О приложении» =====
  const aboutBlock = createBlock({
    id: 'about',
    iconName: 'about',
    emoji: 'ℹ️',
    title: 'О приложении',
  });

  const aboutRow = createRow(`Версия ${APP_VERSION}`);
  aboutRow.appendChild(
    createActionButton('Подробнее', 'btn btn-secondary', openAboutModal)
  );
  aboutBlock.appendChild(aboutRow);

  screen.appendChild(aboutBlock);

  renderMainLayout(container, { content: screen, bottomPanel: null });

  container._modeCleanup = () => {
    if (modesCleanup) {
      modesCleanup();
      modesCleanup = null;
    }
    logger.debug('General mode cleanup done');
  };
}