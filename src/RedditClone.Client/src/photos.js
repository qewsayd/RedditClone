import { useEffect, useRef, useState } from 'react';
import { api, imageUrl, webUrl } from './api';

export const PHOTO_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];

export function fileError(file) {
  if (!file.size) return 'Файл пуст. Выберите другое изображение.';
  if (file.size > 5 * 1024 * 1024) return 'Выберите файл размером до 5 МБ.';
  if (!PHOTO_TYPES.includes(file.type)) return 'Поддерживаются только PNG, JPEG, GIF и WebP.';
  return '';
}

export function imagesOf(item) {
  const urls = item?.imageUrls ?? (item?.imageUrl ? [item.imageUrl] : []);
  return urls.filter(url => imageUrl(url));
}

// Сервер хранит адреса в порядке показа. Новые файлы передаём в том же
// порядке отдельными частями формы, сохраняя ссылки на уже загруженные.
function withPhotos(fields, items) {
  const payload = { ...fields, imageUrls: items.map(photo => photo.file ? 'upload' : photo.url) };
  if (!items.some(photo => photo.file)) return payload;
  const form = new FormData();
  form.append('payload', JSON.stringify(payload));
  for (const { file } of items) if (file) form.append('files', file);
  return form;
}

export function usePhotos(initial, limit) {
  const [items, setItems] = useState(() => imagesOf(initial).map(url => ({ url })));
  const [link, setLink] = useState('');
  const [error, setError] = useState('');
  const [reading, setReading] = useState(false);
  const [progress, setProgress] = useState(null);
  const previews = useRef(new Set());

  function release(url) {
    if (previews.current.delete(url)) URL.revokeObjectURL(url);
  }

  useEffect(() => {
    const urls = previews.current;
    return () => {
      for (const url of urls) URL.revokeObjectURL(url);
      urls.clear();
    };
  }, []);

  function fits(count) {
    if (items.length + count <= limit) return true;
    setError('Можно прикрепить до ' + limit + ' фотографий. Выбрано ' + (items.length + count) + '.');
    return false;
  }

  async function addFiles(files) {
    if (!files.length || reading || !fits(files.length)) return;
    for (const file of files) {
      const problem = fileError(file);
      if (problem) return setError(file.name + ' — ' + problem);
    }
    setError('');
    setReading(true);
    const added = [];
    try {
      for (const file of files) {
        const url = URL.createObjectURL(file);
        previews.current.add(url);
        added.push({ file, url });
        const picture = new Image();
        picture.src = url;
        await picture.decode();
        if (!previews.current.has(url)) return;
      }
      setItems(previous => [...previous, ...added]);
    } catch {
      added.forEach(photo => release(photo.url));
      setError('Не удалось открыть «' + added.at(-1)?.file.name + '». Проверьте файл.');
    } finally { setReading(false); }
  }

  function paste(event) {
    const files = Array.from(event.clipboardData.files).filter(file => file.type.startsWith('image/'));
    if (files.length) {
      if (!event.clipboardData.getData('text/plain')) event.preventDefault();
      addFiles(files);
    }
  }

  function remove(index) {
    release(items[index].url);
    setItems(items.filter((_, i) => i !== index));
    setError('');
  }

  function move(index, delta) {
    const next = [...items];
    const to = index + delta;
    [next[index], next[to]] = [next[to], next[index]];
    setItems(next);
  }

  function reset() {
    items.forEach(item => release(item.url));
    setItems([]);
    setLink('');
    setError('');
  }

  function withLink() {
    const url = link.trim();
    if (!url) return items;
    if (!fits(1)) return null;
    if (!webUrl(url)) {
      setError('Укажите ссылку на изображение с https:// или http://.');
      return null;
    }
    if (items.some(item => item.url === url)) {
      setError('Такая ссылка уже добавлена.');
      return null;
    }
    return [...items, { url }];
  }

  function addLink() {
    const next = withLink();
    if (next) {
      setItems(next);
      setLink('');
      setError('');
    }
  }

  async function save(path, id, fields) {
    const next = withLink();
    if (!next) return null;
    const data = withPhotos(fields, next);
    const uploading = data instanceof FormData;
    if (uploading) setProgress(0);
    try {
      const response = await api({
        method: id ? 'put' : 'post', url: id ? path + '/' + id : path, data,
        ...(uploading && {
          timeout: 180000,
          onUploadProgress: ({ progress }) => {
            if (progress != null) setProgress(Math.round(progress * 100));
          }
        })
      });
      return response.data;
    } finally { setProgress(null); }
  }

  return { items, limit, error, reading, progress, link, addFiles, paste, remove, move, reset, addLink, save,
    changeLink(value) { setLink(value); setError(''); } };
}
