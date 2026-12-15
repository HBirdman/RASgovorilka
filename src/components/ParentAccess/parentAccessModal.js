// src/components/ParentAccess/parentAccessModal.js
// Модалки родительского пароля: установка (первый запуск) и вход (перед редактированием).
import { Modal } from '@components/common/Modal/Modal';
import { createElement } from '@utils/dom';
import {
  hasParentPassword,
  setParentPassword,
  verifyParentPassword,
  getLockRemainingMs,
} from '@services/parentAccess/parentAccess';
import { setParentAuthenticated } from '@state/parentSession';

const MIN_PASSWORD_LENGTH = 4;

function buildPasswordInput(labelText) {
  const row = createElement('div', { className: 'form-row pa-row' });
  const label = createElement('label', {}, labelText);
  const input = createElement('input', {
    type: 'password',
    // числовая клавиатура на планшете/телефоне
    inputmode: 'numeric',
    pattern: '[0-9]*',
    maxlength: '12',
    autocomplete: 'off',
    autocapitalize: 'off',
    spellcheck: 'false',
    className: 'pa-input',
  });
  // только цифры: вырезаем всё остальное (в т.ч. при вставке)
  input.addEventListener('input', () => {
    const digits = input.value.replace(/\D/g, '');
    if (digits !== input.value) input.value = digits;
  });
  row.appendChild(label);
  row.appendChild(input);
  return { row, input };
}

function buildBody(rows) {
  const body = createElement('div', { className: 'parent-access-body' });
  rows.forEach((r) => body.appendChild(r.row));
  const error = createElement('div', { className: 'pa-error hidden' });
  body.appendChild(error);
  const lock = createElement('div', { className: 'pa-lock hidden' });
  body.appendChild(lock);
  return { body, error, lock, inputs: rows.map((r) => r.input) };
}

function showError(el, text) {
  el.textContent = text;
  el.classList.remove('hidden');
}

function hideError(el) {
  el.classList.add('hidden');
}

/** Блокировка с обратным отсчётом: отключает инпуты и кнопки до конца кулдауна. */
function startLockCountdown(lockEl, inputs, setButtonsDisabled, onFinished) {
  let timer = null;

  const tick = () => {
    const remaining = getLockRemainingMs();
    if (remaining <= 0) {
      stop();
      lockEl.classList.add('hidden');
      onFinished();
      return;
    }
    const sec = Math.ceil(remaining / 1000);
    lockEl.textContent = `Слишком много попыток. Повторите через ${sec} с`;
    lockEl.classList.remove('hidden');
  };

  function stop() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  inputs.forEach((i) => (i.disabled = true));
  setButtonsDisabled(true);
  tick();
  timer = setInterval(tick, 250);

  return stop;
}

/**
 * Модалка установки родительского пароля (первый запуск).
 * @returns {Promise<boolean>} true — пароль установлен (допуск дан), false — пропущено/закрыто
 */
export function openSetupPasswordModal() {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    const pw = buildPasswordInput('Придумайте ПИН-код');
    const pw2 = buildPasswordInput('Повторите ПИН-код');
    const { body, error, inputs } = buildBody([pw, pw2]);

    const submit = async () => {
      hideError(error);
      const a = pw.input.value;
      const b = pw2.input.value;
      if (a.length < MIN_PASSWORD_LENGTH) {
        showError(error, `ПИН-код должен содержать не менее ${MIN_PASSWORD_LENGTH} цифр`);
        return;
      }
      if (a !== b) {
        showError(error, 'ПИН-коды не совпадают');
        return;
      }
      await setParentPassword(a);
      modal.close();
      finish(true);
    };

    const modal = new Modal({
      title: 'Родительский ПИН-код',
      body,
      showCloseButton: false,
      buttons: [
        { label: 'Пропустить', action: () => { modal.close(); finish(false); } },
        { label: 'Сохранить', primary: true, action: submit },
      ],
      onClose: () => finish(false),
    });
    modal.open();

    inputs.forEach((input) => {
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          submit();
        }
      });
    });
    setTimeout(() => pw.input.focus(), 350);
  });
}

/**
 * Модалка ввода пароля для входа в режим редактирования.
 * После 3 неверных попыток — кулдаун 1 минута (переживает перезапуск).
 * @param {Object} [opts]
 * @param {string} [opts.title='Режим редактирования'] - заголовок окна
 * @returns {Promise<boolean>} true — пароль верный
 */
export function openUnlockModal({ title = 'Режим редактирования' } = {}) {
  return new Promise((resolve) => {
    let settled = false;
    let countdownStop = null;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      if (countdownStop) countdownStop();
      resolve(result);
    };

    const pw = buildPasswordInput('Введите ПИН-код');
    const { body, error, lock, inputs } = buildBody([pw]);

    let buttonsDisabled = false;
    const setButtonsDisabled = (disabled) => {
      buttonsDisabled = disabled;
      modal.element?.querySelectorAll('.modal-footer .category').forEach((b) => {
        b.style.pointerEvents = disabled ? 'none' : '';
        b.style.opacity = disabled ? '0.5' : '';
      });
    };

    const submit = async () => {
      if (buttonsDisabled) return;
      hideError(error);
      const result = await verifyParentPassword(pw.input.value);

      if (result.ok) {
        modal.close();
        finish(true);
        return;
      }
      if (result.locked) {
        // Блокировка: либо сработала после этой попытки, либо уже шла
        countdownStop = startLockCountdown(
          lock,
          inputs,
          setButtonsDisabled,
          () => {
            setButtonsDisabled(false);
            pw.input.disabled = false;
            pw.input.focus();
          }
        );
        return;
      }
      showError(error, `Неверный ПИН-код. Осталось попыток: ${result.attemptsLeft}`);
    };

    const modal = new Modal({
      title,
      body,
      showCloseButton: true,
      buttons: [
        { label: 'Отмена', action: () => { modal.close(); finish(false); } },
        { label: 'Войти', primary: true, action: submit },
      ],
      onClose: () => finish(false),
    });
    modal.open();

    // Если блокировка уже активна (модалку закрыли и открыли снова) — сразу показываем отсчёт
    if (getLockRemainingMs() > 0) {
      countdownStop = startLockCountdown(
        lock,
        inputs,
        setButtonsDisabled,
        () => {
          setButtonsDisabled(false);
          pw.input.disabled = false;
          pw.input.focus();
        }
      );
    } else {
      pw.input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          submit();
        }
      });
      setTimeout(() => pw.input.focus(), 350);
    }
  });
}

/**
 * Запрос доступа к режиму редактирования:
 * нет пароля — предлагаем установить (установка даёт допуск);
 * есть пароль — просим ввести.
 * При успешном проходе открывается «родительская сессия» (см. parentSession):
 * дальше карандаш и шестерёнка переключаются свободно, без повторного ПИН.
 * @param {Object} [opts]
 * @param {string} [opts.title] - заголовок окна ввода ПИН-кода
 * @returns {Promise<boolean>} true — доступ разрешён
 */
export async function requestEditAccess(opts = {}) {
  let allowed;
  if (!hasParentPassword()) {
    allowed = await openSetupPasswordModal();
  } else {
    allowed = await openUnlockModal(opts);
  }
  if (allowed) setParentAuthenticated(true);
  return allowed;
}