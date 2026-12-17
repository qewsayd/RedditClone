import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { imagesOf } from '../photos';
import { Picture } from './UI';

function useGestures(ref, step) {
  const start = useRef(null);
  const enabled = !!step;
  useEffect(() => {
    const node = ref.current;
    if (!node || !enabled) return;
    // При горизонтальном свайпе браузер может принять следующий тап за
    // остановку прокрутки. Вертикальный скролл и масштабирование оставляем браузеру.
    function move(event) {
      if (!start.current || event.touches.length !== 1 || !event.cancelable) return;
      const dx = Math.abs(event.touches[0].clientX - start.current.clientX);
      const dy = Math.abs(event.touches[0].clientY - start.current.clientY);
      if (dx > 8 && dx > dy * 1.5) event.preventDefault();
    }
    node.addEventListener('touchmove', move, { passive: false });
    return () => node.removeEventListener('touchmove', move);
  }, [ref, enabled]);

  if (!enabled) return {};
  return {
    onKeyDown(event) {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        step(event.key === 'ArrowLeft' ? -1 : 1);
      }
    },
    onTouchStart(event) {
      start.current = event.touches.length === 1 ? event.touches[0] : null;
    },
    onTouchCancel() { start.current = null; },
    onTouchEnd(event) {
      if (!start.current || event.touches.length) return;
      const dx = event.changedTouches[0].clientX - start.current.clientX;
      const dy = event.changedTouches[0].clientY - start.current.clientY;
      start.current = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
    }
  };
}

function Viewer({ src, alt, controls, close, step }) {
  const ref = useRef(null);
  const gestures = useGestures(ref, step);
  useEffect(() => {
    const node = ref.current;
    node.showModal();
    return () => node.close();
  }, []);
  return <dialog ref={ref} className="photo-viewer" aria-label="Просмотр фотографий"
    onCancel={event => { event.preventDefault(); close(); }} {...gestures}>
    <div className="viewer-stage" onClick={event => { if (event.target === event.currentTarget) close(); }}>
      <Picture src={src} className="viewer-image" alt={alt}/>
    </div>
    <div className="viewer-tools">
      <a href={src} target="_blank" rel="noopener noreferrer" aria-label="Открыть оригинал" title="Открыть оригинал">
        <ArrowUpRight size={22}/>
      </a>
      {controls}
      <button type="button" autoFocus aria-label="Закрыть" onClick={close}><X size={23}/></button>
    </div>
  </dialog>;
}

export default function Gallery({ item, compact = false, detail = false }) {
  const photos = imagesOf(item);
  const [selected, setSelected] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const ref = useRef(null);
  const count = photos.length;
  const gestures = useGestures(ref, !compact && count > 1 ? step : null);
  if (!count) return null;
  const index = Math.min(selected, count - 1);
  const label = compact ? 'Фото к комментарию' : item.title;
  const alt = count > 1 ? label + ' · ' + (index + 1) + ' из ' + count : label;
  const picture = <Picture src={photos[index]} className="post-img" alt={alt} loading={detail ? 'eager' : 'lazy'}/>;

  if (!compact && !detail && count === 1)
    return <Link className="media-link" to={'/posts/' + item.id}>{picture}</Link>;

  function step(delta) {
    setSelected((index + delta + count) % count);
  }

  const controls = count > 1 && <>
    <button className="photo-prev" type="button" aria-label="Предыдущее фото" onClick={() => step(-1)}>
      <ChevronLeft size={22}/>
    </button>
    <span className="photo-count" aria-live="polite" aria-atomic="true">{index + 1} / {count}</span>
    <button className="photo-next" type="button" aria-label="Следующее фото" onClick={() => step(1)}>
      <ChevronRight size={22}/>
    </button>
  </>;

  return <>
    {compact ? <div className="comment-gallery">
      {photos.map((src, i) => <button key={src} type="button" aria-label={'Открыть фото ' + (i + 1) + ' из ' + count}
        onClick={() => { setSelected(i); setExpanded(true); }}>
        <Picture src={src} alt={label + ' ' + (i + 1)} loading="lazy"/>
      </button>)}
    </div> : <div className="post-gallery media-link" role="group" aria-label="Фотографии публикации" ref={ref} {...gestures}>
      <button type="button" className="gallery-open" aria-label={'Открыть фото ' + (index + 1) + ' из ' + count}
        onClick={() => setExpanded(true)}>{picture}</button>
      {controls}
    </div>}
    {expanded && <Viewer src={photos[index]} alt={alt} controls={controls} step={count > 1 ? step : null}
      close={() => setExpanded(false)}/>}
  </>;
}
