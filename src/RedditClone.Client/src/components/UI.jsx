import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Check, Code2, Compass, ImageOff, Inbox, LoaderCircle, Palette, Plus, Rocket, Trees, UsersRound, X } from 'lucide-react';
import { errorText, imageUrl } from '../api';
import { useLoginLink, useSite } from '../site';
import { BottomSheet, useMobile } from './Mobile';

export function countLabel(n, one, few, many) {
  const num = Math.abs(n);
  const word = num % 100 >= 11 && num % 100 <= 14 ? many
    : num % 10 === 1 ? one : num % 10 >= 2 && num % 10 <= 4 ? few : many;
  return n.toLocaleString('ru-RU') + ' ' + word;
}
export const subscribers = n => countLabel(n, 'подписчик', 'подписчика', 'подписчиков');
export const postCount = n => countLabel(n, 'пост', 'поста', 'постов');
export const commentCount = n => countLabel(n, 'комментарий', 'комментария', 'комментариев');

export function Time({ date, full = false }) {
  const value = new Date(date);
  const elapsed = Math.floor((Date.now() - value.getTime()) / 60000);
  const absolute = value.toLocaleString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric',
    hour: '2-digit', minute: '2-digit' });
  let text = absolute;
  if (!full) {
    if (elapsed < 1) text = 'только что';
    else if (elapsed < 60) text = elapsed + ' мин назад';
    else if (elapsed < 1440) text = Math.floor(elapsed / 60) + ' ч назад';
    else text = value.toLocaleDateString('ru-RU', {
      day: 'numeric', month: 'short',
      ...(value.getFullYear() !== new Date().getFullYear() && { year: 'numeric' })
    });
  }
  return <time dateTime={date} title={absolute}>{text}</time>;
}

const colors = ['#7151dc', '#007f82', '#cf4d64', '#b16824', '#3567d6', '#805098', '#39844d'];
export function Avatar({ person, group, size = 36 }) {
  const [failed, setFailed] = useState('');
  const name = group?.name || person?.username || '?';
  const picture = imageUrl(person?.avatarUrl);
  const code = [...name].reduce((sum, ch) => 31 * sum + ch.charCodeAt(0) | 0, 0) >>> 0;
  let content = name[0].toUpperCase();
  let backgroundColor = colors[code % colors.length];
  if (group) {
    const symbol = group.name.toLowerCase();
    const tech = /^(it|webdev|tech|programming|code|react)$/.test(symbol);
    const Icon = tech ? Code2 : [Trees, Palette, Compass, UsersRound, Rocket][code % 5];
    if (tech) backgroundColor = '#565ace';
    if (symbol === 'demo') {
      backgroundColor = '#ff541c';
      content = <img src="/mark.svg" alt="" />;
    } else content = <Icon size={Math.round(size * .59)} strokeWidth={2.2} />;
  } else if (picture && failed !== picture) {
    content = <img src={picture} referrerPolicy="no-referrer" alt="" onError={() => setFailed(picture)} />;
  }
  return <span aria-hidden="true" className="avatar" style={{ backgroundColor, width: size, height: size, fontSize: Math.floor(size * .44) }}>{content}</span>;
}

export function Subscribe({ group, compact = false }) {
  const { user, subscribe, subscriptionBusy } = useSite();
  const login = useLoginLink();
  const joined = group.isSubscribed;
  const title = (joined ? 'Отписаться от ' : 'Подписаться на ') + group.title;
  const className = (compact ? 'icon-btn join-icon' : 'btn small') + (joined ? ' joined' : ' join');
  const label = <>
    {joined ? <Check size={17} /> : <Plus size={17} />}
    {!compact && (joined ? 'Отписаться' : 'Подписаться')}
  </>;
  if (!user) return <Link {...login} className={className} aria-label={title} title={title}>{label}</Link>;
  return <button type="button" className={className} onClick={() => subscribe(group)}
    aria-label={title} aria-pressed={joined} title={title} disabled={subscriptionBusy.has(group.id)}>{label}</button>;
}

export function Loading({ text = 'Загрузка…' }) {
  return <div className="loading" role="status"><LoaderCircle className="spin" size={23} /> {text}</div>;
}

export function Failure({ error, retry, to = '/', label = 'На главную' }) {
  const missing = error?.response?.status === 404;
  return <div className="panel blank" role="alert">
    <AlertCircle size={30} />
    <h2>{typeof error === 'string' ? error : errorText(error)}</h2>
    {!missing && retry && <button className="btn primary" onClick={retry}>Повторить</button>}
    <Link className="action-link" to={to}>{label}</Link>
  </div>;
}

export function Blank({ title, text, to, label, icon: Icon = Inbox }) {
  return <div className="panel blank">
    <span className="round-illustration"><Icon size={28} /></span>
    <h2>{title}</h2>
    {text && <p>{text}</p>}
    {to && <Link className="btn secondary" to={to}>{label}</Link>}
  </div>;
}

export function InlineError({ error }) {
  return error ? <p className="inline-error" role="alert"><AlertCircle size={18}/>{error}</p> : null;
}

export function BackLink({ to = '/', children = 'К ленте' }) {
  return <Link to={to} className="back"><ArrowLeft size={17}/>{children}</Link>;
}

export function Picture({ src, alt, className = '', loading }) {
  const [error, setError] = useState('');
  if (src === error || !src) return <span className="image-error"><ImageOff size={20}/>Не удалось загрузить изображение</span>;
  return <img src={src} alt={alt} loading={loading} referrerPolicy="no-referrer" className={className} onError={() => setError(src)} />;
}

export function Menu({ label, button, children, className = 'icon-btn' }) {
  const [open, setOpen] = useState(false);
  const mobile = useMobile();
  const box = useRef(null);
  useEffect(() => {
    if (!open || mobile) return;
    function close(e) {
      if (e.key === 'Escape') {
        setOpen(false);
        box.current?.querySelector('button').focus();
      } else if (!e.key && !box.current?.contains(e.target)) setOpen(false);
    }
    document.addEventListener('keydown', close);
    document.addEventListener('pointerdown', close);
    document.addEventListener('focusin', close);
    return () => {
      document.removeEventListener('keydown', close);
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('focusin', close);
    };
  }, [open, mobile]);
  return <div ref={box} className="menu">
    <button type="button" aria-label={label} aria-expanded={open} className={className} onClick={() => setOpen(o => !o)}>{button}</button>
    {open && (mobile ? <BottomSheet title={label} close={() => setOpen(false)}>
      <div className="sheet-items" onClick={() => setOpen(false)}>{children}</div>
    </BottomSheet> : <div className="menu-items" onClick={() => setOpen(false)}>{children}</div>)}
  </div>;
}

export function Dialog({ title, close, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return <dialog ref={ref} aria-label={title} className="dialog"
    onCancel={event => { event.preventDefault(); close(); }}
    onClick={event => { if (event.target === ref.current) close(); }}>
    <div>
      <div className="row-between"><h2>{title}</h2><button className="icon-btn" onClick={close} aria-label="Закрыть"><X size={20}/></button></div>
      {children}
    </div>
  </dialog>;
}
