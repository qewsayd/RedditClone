import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ImagePlus, Link2, Plus, X } from 'lucide-react';
import { PHOTO_TYPES } from '../photos';
import { InlineError, Picture } from './UI';

function Thumbnails({ photos, disabled }) {
  const count = photos.items.length;
  if (!count) return null;
  return <div className="draft-photos" aria-label="Выбранные фотографии" role="group">
    {photos.items.map(({ url }, index) => <div className="draft-photo" key={url}>
      <Picture className="preview-image" src={url} alt={'Фотография ' + (index + 1)}/>
      <button type="button" className="photo-remove" disabled={disabled} onClick={() => photos.remove(index)}
        title="Убрать изображение" aria-label={count === 1 ? 'Убрать изображение' : 'Убрать фото ' + (index + 1)}>
        <X size={16}/>
      </button>
      {count > 1 && <div className="photo-order">
        <button type="button" disabled={disabled || index === 0} onClick={() => photos.move(index, -1)}
          aria-label={'Передвинуть фото ' + (index + 1) + ' влево'}><ChevronLeft size={17}/></button>
        <span>{index + 1}</span>
        <button type="button" disabled={disabled || index === count - 1} onClick={() => photos.move(index, 1)}
          aria-label={'Передвинуть фото ' + (index + 1) + ' вправо'}><ChevronRight size={17}/></button>
      </div>}
    </div>)}
  </div>;
}

export default function PhotoPicker({ photos, busy, compact = false, children }) {
  const choose = useRef(null);
  const [byLink, setByLink] = useState(false);
  const count = photos.items.length;
  const full = count >= photos.limit;
  const disabled = busy || photos.reading;
  const hint = 'До ' + photos.limit + ' фото, каждое до 5 МБ';
  const input = <input type="file" ref={choose} hidden multiple accept={PHOTO_TYPES.join(',')}
    aria-label={compact ? 'Фотографии к комментарию' : 'Фотографии к публикации'}
    disabled={disabled || full} onChange={event => {
      const files = Array.from(event.target.files);
      event.target.value = '';
      photos.addFiles(files);
    }}/>;
  const previews = <>
    <Thumbnails photos={photos} disabled={disabled}/>
    {busy && photos.progress != null && <progress className="photo-progress" max={100} value={photos.progress}
      aria-label="Загрузка фотографий"/>}
  </>;

  if (compact) return <div className="comment-photos">
    {input}
    {previews}
    <InlineError error={photos.error}/>
    <div className="buttons">
      <button type="button" className="attach-photo" title={hint} aria-label={'Прикрепить фото. ' + hint}
        disabled={disabled || full} onClick={() => choose.current.click()}>
        <ImagePlus size={20}/><span>Фото</span>
      </button>
      {children}
    </div>
    {(count > 0 || photos.reading) && <small aria-live="polite">
      {photos.reading ? 'Проверяем фотографии…' : 'Фото ' + count + ' из ' + photos.limit + ' · до 5 МБ каждое'}
    </small>}
  </div>;

  return <div className="photo-picker" role="group" aria-label="Фотографии"
    onDragOver={event => { if (event.dataTransfer.types.includes('Files')) event.preventDefault(); }}
    onDrop={event => {
      if (!event.dataTransfer.files.length) return;
      event.preventDefault();
      if (!disabled) photos.addFiles(Array.from(event.dataTransfer.files));
    }}>
    <div className="photo-heading">Фотографии <small aria-live="polite">{count} / {photos.limit}</small></div>
    {input}
    {previews}
    {!full && <div className="photo-source">
      <button type="button" className="photo-select" disabled={disabled} onClick={() => choose.current.click()}>
        <ImagePlus size={20}/>{photos.reading ? 'Проверяем…' : count ? 'Ещё фото' : 'Добавить фото'}
      </button>
      <button type="button" className="photo-toggle" disabled={disabled} aria-expanded={byLink}
        onClick={() => { setByLink(!byLink); photos.changeLink(''); }}>
        <Link2 size={17}/>По ссылке
      </button>
    </div>}
    {byLink && (!full || photos.link) && <div className="photo-url">
      <input type="url" name="imageUrl" className="input" placeholder="https://…" maxLength={2048}
        value={photos.link} disabled={disabled} aria-label="Ссылка на фотографию" autoFocus
        onKeyDown={event => {
          if (event.key === 'Enter') { event.preventDefault(); photos.addLink(); }
        }} onChange={event => photos.changeLink(event.target.value)}/>
      <button type="button" className="icon-btn outline" disabled={disabled || !photos.link.trim()}
        aria-label="Добавить фото по ссылке" onClick={photos.addLink}><Plus size={20}/></button>
    </div>}
    <small>PNG, JPEG, GIF или WebP · до 5 МБ на файл{count > 1 && ' · Первое фото будет обложкой'}</small>
    <InlineError error={photos.error}/>
  </div>;
}
