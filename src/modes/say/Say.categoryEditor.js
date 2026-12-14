// src/modes/say/Say.categoryEditor.js
import { openVerticalEditor } from '@components/common/VerticalEditor';
import { toast } from '@utils/toast';
import { findCardImage } from '@utils/cardBank';
import { replenishCategoryFromBank } from '@config/defaultData';
import { saveProfile } from '@storage/appStorage';
import { createColorPalette } from '@components/common/VerticalEditor/preview/colorPalette'; // <-- ДОБАВИТЬ ИМПОРТ

export function openCategoryEditor(category, onSave, onDelete, options = {}) {
  const { profile = null, onReplenished = null } = options;
  const entity = { ...category };

  openVerticalEditor({
    title: 'Редактировать категорию',
    entity,
    editorType: 'category',
    preview: true,
    previewSides: createColorPalette,
    onSave: (updated, done) => {
      if (!updated.name || !updated.name.trim()) {
        toast('Введите название', 'error');
        return;
      }
      Object.assign(category, updated);
      onSave(category, done);
    },
    onDelete: onDelete ? (deletedEntity, done) => onDelete(deletedEntity, done) : null,
    fields: [
      {
        id: 'name',
        label: 'Название',
        type: 'text',
        required: true,
        placeholder: 'Например: Еда',
        onChange: (value, ent) => {
          if (ent.imageId) return;
          const found = findCardImage(value);
          if (found) {
            ent.imagePath = found;
          } else {
            ent.imagePath = null;
          }
        },
      },
      {
        id: 'hidden',
        label: 'Скрыть в основном режиме',
        type: 'toggle',
      },
    ],
    buttons: [
      {
        id: 'save',
        label: '💾 Сохранить',
        variant: 'primary',
      },
      ...(profile
        ? [
            {
              id: 'replenish',
              label: '📥 Пополнить из базы',
              action: (ent) => {
                const added = replenishCategoryFromBank(profile, ent.id);
                if (added > 0) {
                  saveProfile(profile);
                  toast(`Добавлено карточек: ${added}`);
                  if (onReplenished) onReplenished();
                } else {
                  toast('В базе нет новых карточек для этой категории');
                }
              },
            },
          ]
        : []),
      {
        id: 'delete',
        label: '🗑️ Удалить',
        variant: 'danger',
      },
    ],
  });
}
