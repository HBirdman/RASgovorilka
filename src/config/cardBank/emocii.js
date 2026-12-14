// src/config/cardBank/emocii.js
// Карточки категории «Эмоции».
// Отдельных изображений эмоций в проекте нет, поэтому карточки используют
// слова-эмоции из папки «glagoli» (imageFolder: 'glagoli').

export const EMOCII = [
  {
    word: 'радоваться',
    filename: 'радоваться.webp',
    category: 'emocii',
    imageFolder: 'glagoli',
    emoji: '😃',
    wordType: 'verb',
    gender: null,
    synonyms: ['радость', 'веселиться'],
    variants: ['радоваться_2.webp'],
  },
  {
    word: 'смеяться',
    filename: 'смеяться.webp',
    category: 'emocii',
    imageFolder: 'glagoli',
    emoji: '😂',
    wordType: 'verb',
    gender: null,
    synonyms: ['смех', 'хохотать'],
    variants: ['смеяться_2.webp'],
  },
  {
    word: 'пугаться',
    filename: 'пугаться.webp',
    category: 'emocii',
    imageFolder: 'glagoli',
    emoji: '😨',
    wordType: 'verb',
    gender: null,
    synonyms: [],
    variants: ['пугаться_2.webp'],
  },
  {
    word: 'скучать',
    filename: 'скучать.webp',
    category: 'emocii',
    imageFolder: 'glagoli',
    emoji: '🥱',
    wordType: 'verb',
    gender: null,
    synonyms: ['скука', 'грусть'],
    variants: [],
  },
];