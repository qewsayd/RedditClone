import { useId, useRef, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { imageUrl } from '../api';
import { InlineError, Picture } from './UI';

export default function ImageField({ value, change, reading, setReading, avatar = false }) {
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
    if (!file.size) return setError('Файл пуст. Выберите другое изображение.');
    if (file.size > 5 * 1024 * 1024) return setError('Выберите файл размером до 5 МБ.');
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type))
      return setError('Поддерживаются только PNG, JPEG, GIF и WebP.');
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
    <label htmlFor={id}>{avatar ? 'Аватар' : 'Изображение'}</label>
    <div className="image-input">
      {!local && <input id={id} className="input" name={avatar ? 'avatarUrl' : 'imageUrl'} maxLength={2048}
        value={value} onChange={event => { setError(''); change(event.target.value); }}
        placeholder="https://…" type="url" disabled={reading}/>}
      <input hidden ref={choose} type="file" accept="image/png,image/jpeg,image/gif,image/webp" onChange={select}
        aria-label={avatar ? 'Загрузить аватар' : 'Загрузить изображение'}/>
      <button type="button" className="btn secondary" disabled={reading} onClick={() => choose.current.click()}>
        <ImagePlus size={18}/>{reading ? 'Чтение…' : local ? 'Заменить' : 'Выбрать файл'}
      </button>
      {value && <button className="icon-btn outline" title="Убрать изображение" aria-label="Убрать изображение"
        type="button" disabled={reading} onClick={() => { change(''); setError(''); }}><X size={18}/></button>}
    </div>
    <small>PNG, JPEG, GIF или WebP до 5 МБ</small>
    <InlineError error={error}/>
    {src && <Picture src={src} className={avatar ? 'preview-avatar' : 'preview-image'} alt="Предпросмотр изображения"/>}
  </div>;
}
