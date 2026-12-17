import { useId, useRef, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { imageUrl } from '../api';
import { PHOTO_TYPES, fileError } from '../photos';
import { InlineError, Picture } from './UI';

export default function ImageField({ value, change, reading, setReading }) {
  const id = useId();
  const choose = useRef(null);
  const [error, setError] = useState('');
  const local = value.startsWith('/api/images/') || value.startsWith('data:image/');
  const src = local ? value : imageUrl(value);
  function select(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    const problem = fileError(file);
    if (problem) return setError(problem);
    const reader = new FileReader();
    setReading(true);
    reader.onload = async () => {
      try {
        const picture = new Image();
        picture.src = reader.result;
        await picture.decode();
        change(reader.result);
      } catch {
        setError('Не удалось открыть изображение. Выберите другой файл.');
      } finally { setReading(false); }
    };
    reader.onerror = () => {
      setError('Не удалось прочитать файл.');
      setReading(false);
    };
    reader.readAsDataURL(file);
  }

  return <div className="image-field">
    <label htmlFor={id}>Аватар</label>
    <div className="image-input">
      {!local && <input id={id} className="input" name="avatarUrl" maxLength={2048}
        value={value} onChange={event => { setError(''); change(event.target.value); }}
        placeholder="https://…" type="url" disabled={reading}/>}
      <input hidden ref={choose} type="file" accept={PHOTO_TYPES.join(',')} onChange={select}
        aria-label="Загрузить аватар"/>
      <button type="button" className="btn secondary" disabled={reading} onClick={() => choose.current.click()}>
        <ImagePlus size={18}/>{reading ? 'Чтение…' : local ? 'Заменить' : 'Выбрать файл'}
      </button>
      {value && <button className="icon-btn outline" title="Убрать изображение" aria-label="Убрать изображение"
        type="button" disabled={reading} onClick={() => { change(''); setError(''); }}><X size={18}/></button>}
    </div>
    <small>PNG, JPEG, GIF или WebP до 5 МБ</small>
    <InlineError error={error}/>
    {src && <Picture src={src} className="preview-avatar" alt="Предпросмотр изображения"/>}
  </div>;
}
