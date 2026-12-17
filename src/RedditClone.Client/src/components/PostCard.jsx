import { Fragment, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowBigDown, ArrowBigUp, ArrowLeft, ArrowUpRight, Bookmark, Check, Copy, Ellipsis, MessageCircle,
  Pencil, Share2, Trash2 } from 'lucide-react';
import { api, errorText, imageUrl, webUrl } from '../api';
import { useLoginLink, useSite } from '../site';
import { PageActions, useMobile } from './Mobile';
import { Avatar, Dialog, Menu, Picture, Time, commentCount } from './UI';

export function Vote({ item, kind = 'post', onChange }) {
  const { user, notify } = useSite();
  const login = useLoginLink();
  const [busy, setBusy] = useState(false);

  async function send(value) {
    if (busy) return;
    setBusy(true);
    try {
      const { data } = await api.post('/votes/' + kind + '/' + item.id, { value });
      onChange(data);
    } catch (error) {
      notify(errorText(error), true);
    } finally {
      setBusy(false);
    }
  }

  function arrow(value) {
    const active = item.userVote === value;
    const Icon = value === 1 ? ArrowBigUp : ArrowBigDown;
    const title = active ? 'Отменить голос' : value === 1 ? 'Голос за' : 'Голос против';
    const attrs = { title, 'aria-label': title, className: value === 1 ? 'up' : 'down' };
    const icon = <Icon size={21} strokeWidth={1.9} fill={active ? 'currentColor' : 'none'} />;
    if (!user) return <Link {...attrs} {...login}>{icon}</Link>;
    return <button {...attrs} aria-pressed={active} disabled={busy} onClick={() => send(value)}>{icon}</button>;
  }

  return <div className={'vote pill value-' + item.userVote} role="group" aria-label="Рейтинг">
    {arrow(1)}<b aria-live="polite">{item.score}</b>{arrow(-1)}
  </div>;
}

export default function PostCard({ post, detail = false, change, deleted, preview = false }) {
  const { user, confirm, notify, groups } = useSite();
  const mobile = useMobile();
  const ActionRow = detail && mobile ? PageActions : Fragment;
  const [saving, setSaving] = useState(false);
  const [manualLink, setManualLink] = useState('');
  const login = useLoginLink();
  const navigate = useNavigate();
  const path = '/posts/' + post.id;
  const groupPath = '/communities/' + post.communityId;
  const comments = path + '#comments';
  const link = webUrl(post.linkUrl);
  const demo = !post.imageUrl && post.id === 1 && post.community.name === 'demo' && post.author.username === 'demo';
  const media = demo ? '/welcome.svg' : imageUrl(post.imageUrl);
  const Heading = detail ? 'h1' : 'h2';

  async function save() {
    if (saving) return;
    setSaving(true);
    try {
      const { data } = await api.post(path + '/save');
      change(data);
      notify(data.isSaved ? 'Пост добавлен в сохранённое' : 'Пост убран из сохранённого');
    } catch (error) { notify(errorText(error), true); }
    finally { setSaving(false); }
  }

  async function remove() {
    const message = 'Публикация «' + post.title + '» исчезнет вместе со всеми комментариями. Это действие нельзя отменить.';
    if (!await confirm(post.canEdit ? 'Удалить публикацию?' : 'Удалить публикацию участника?', message)) return;
    try {
      await api.delete(path);
      groups.reload();
      notify('Публикация удалена');
      if (detail) navigate(groupPath, { replace: true });
      else deleted();
    } catch (error) { notify(errorText(error), true); }
  }

  async function share() {
    const url = new URL(path, window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      notify('Ссылка скопирована');
    } catch { setManualLink(url); }
  }

  const bookmark = <Bookmark size={20} fill={post.isSaved ? 'currentColor' : 'none'} />;
  const more = !preview && <Menu label="Действия с публикацией" button={<Ellipsis size={22} />}>
        <button onClick={share}><Copy size={17}/>Скопировать ссылку</button>
        {post.canEdit && <Link to={path + '/edit'}><Pencil size={17}/>Редактировать</Link>}
        {post.canDelete && <button className="red" onClick={remove}><Trash2 size={17}/>Удалить пост</button>}
      </Menu>;
  const heading = <Heading>{post.title}</Heading>;
  const body = post.content && <p className="post-content">{post.content}</p>;
  const picture = media && <Picture className={'post-img' + (demo ? ' demo' : '')} src={media} alt={post.title}/>;
  return <article className={'panel post' + (detail ? ' full' : '')} aria-label={post.title}>
    <header className="post-meta">
      <Link to={groupPath} aria-label={post.community.title}><Avatar group={post.community} size={40}/></Link>
      <div>
        <Link to={groupPath} className="post-community">{post.community.title}</Link>
        <div className="meta"><Link to={'/users/' + post.authorId}>{post.author.username}</Link>
          <span aria-hidden="true">·</span><Time date={post.createdAt} /></div>
      </div>
      {!mobile && more}
    </header>
    {detail ? <>{heading}{body}</> : <Link to={path} className="post-open">{heading}{body}</Link>}
    {picture && (detail ? <a href={media} target="_blank" rel="noopener noreferrer" className="media-link">{picture}</a>
      : <Link className="media-link" to={path}>{picture}</Link>)}
    {link && <a className="external" href={link.href} target="_blank" rel="noopener noreferrer" title={link.href}>
      <ArrowUpRight size={17}/><span>{link.host + (link.pathname === '/' ? '' : link.pathname)}</span>
    </a>}
    {!preview && <ActionRow><footer className="post-actions">
      {detail && mobile && <button className="icon-btn back-post" aria-label="Назад"
        onClick={() => navigate(window.history.state?.idx > 0 ? -1 : '/')}><ArrowLeft size={21}/></button>}
      <Vote item={post} onChange={change}/>
      <Link to={comments} className="pill comment-link" aria-label={commentCount(post.commentCount)} title={commentCount(post.commentCount)}
        onClick={() => { if (detail) document.getElementById('comments')?.scrollIntoView(); }}>
        <MessageCircle size={18}/>{post.commentCount}
      </Link>
      <button className="pill share" onClick={share} aria-label="Поделиться" title="Скопировать ссылку">
        <Share2 size={17}/><span>Поделиться</span>
      </button>
      {user ? <button className="icon-btn save" aria-label={post.isSaved ? 'Убрать из сохранённого' : 'Сохранить'}
        aria-pressed={post.isSaved} disabled={saving} onClick={save} title={post.isSaved ? 'Убрать из сохранённого' : 'Сохранить'}>{bookmark}</button>
        : <Link {...login} className="icon-btn save" aria-label="Сохранить" title="Сохранить">{bookmark}</Link>}
      {mobile && more}
    </footer></ActionRow>}
    {manualLink && <Dialog title="Ссылка на публикацию" close={() => setManualLink('')}>
      <input className="input" value={manualLink} readOnly onFocus={e => e.target.select()} autoFocus />
      <button className="btn primary" onClick={() => setManualLink('')}><Check size={18}/>Готово</button>
    </Dialog>}
  </article>;
}
