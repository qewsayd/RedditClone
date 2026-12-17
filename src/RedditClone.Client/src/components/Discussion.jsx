import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { MessageCircle, Pencil, Reply, Trash2 } from 'lucide-react';
import { api, errorText } from '../api';
import { useLoginLink, useSite } from '../site';
import useResource from '../useResource';
import { Avatar, Failure, InlineError, Loading, Time } from './UI';
import { Vote } from './PostCard';
import { usePhotos } from '../photos';
import PhotoPicker from './PhotoPicker';
import Gallery from './Gallery';

function CommentEditor({ postId, parent, editing, done, cancel }) {
  const [text, setText] = useState(editing?.content || '');
  const photos = usePhotos(editing, 5);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const placeholder = editing ? 'Текст комментария' : parent ? 'Ответ для ' + parent.author.username : 'Напишите комментарий…';
  async function submit(e) {
    e.preventDefault();
    if (busy || photos.reading || !text.trim()) return;
    const data = editing ? { content: text } : { content: text, postId, parentCommentId: parent?.id || null };
    setBusy(true);
    setError('');
    try {
      if (!await photos.save('/comments', editing?.id, data)) return;
      setText('');
      photos.reset();
      done();
    } catch (error) { setError(errorText(error)); }
    finally { setBusy(false); }
  }
  return <form className="comment-box" onSubmit={submit}>
    <textarea rows={2} maxLength={5000} value={text} placeholder={placeholder} aria-label={placeholder} disabled={busy}
      onPaste={photos.paste}
      autoFocus={!!cancel} onChange={event => setText(event.target.value)} onKeyDown={event => {
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) event.currentTarget.form.requestSubmit();
        if (event.key === 'Escape') cancel?.();
      }}/>
    <InlineError error={error}/>
    <PhotoPicker photos={photos} busy={busy} compact>
      {cancel && <button className="btn quiet small" type="button" disabled={busy} onClick={cancel}>Отмена</button>}
      <button className="btn primary small" disabled={!text.trim() || busy || photos.reading}>
        {busy ? 'Отправка…' : editing ? 'Сохранить' : parent ? 'Ответить' : 'Отправить'}
      </button>
    </PhotoPicker>
  </form>;
}

function Comment({ item, reload, change, depth = 0 }) {
  const { user, confirm, notify } = useSite();
  const [mode, setMode] = useState('');
  const login = useLoginLink();
  const profile = '/users/' + item.authorId;
  async function remove() {
    const message = item.replies.length ? 'Комментарий и его вложения исчезнут. Ответы других участников останутся.'
      : 'Восстановить комментарий и его вложения после удаления не получится.';
    if (!await confirm('Удалить комментарий?', message)) return;
    try {
      await api.delete('/comments/' + item.id);
      notify('Комментарий удалён');
      reload();
    } catch (error) { notify(errorText(error), true); }
  }
  return <div id={'comment-' + item.id} className={'comment' + (depth > 0 ? ' reply' : '')}>
    {item.isDeleted ? <p className="deleted">Комментарий удалён</p> : <>
      <div className="comment-meta">
        <Link to={profile}><Avatar person={item.author} size={29}/>{item.author.username}</Link>
        <span>·</span><Time date={item.createdAt}/>
      </div>
      {mode !== 'edit' && <>
        <p className="comment-text">{item.content}</p>
        <Gallery item={item} compact/>
      </>}
      <div className="comment-actions">
        <Vote item={item} kind="comment" onChange={data => change(item.id, data)}/>
        {depth < 16 && (user
          ? <button className="text-button" onClick={() => setMode(mode === 'reply' ? '' : 'reply')}><Reply size={16}/>Ответить</button>
          : <Link className="text-button" {...login}><Reply size={16}/>Ответить</Link>)}
        {item.canEdit && <button className="icon-btn" title="Редактировать" aria-label="Редактировать комментарий"
          onClick={() => setMode('edit')}><Pencil size={15}/></button>}
        {item.canDelete && <button className="icon-btn" title="Удалить" aria-label="Удалить комментарий" onClick={remove}>
          <Trash2 size={15}/></button>}
      </div>
      {mode && <CommentEditor key={mode} postId={item.postId}
        parent={mode === 'reply' ? item : null} editing={mode === 'edit' ? item : null}
        done={() => { setMode(''); reload(); }} cancel={() => setMode('')}/>}
    </>}
    {item.replies.length > 0 && <div className={'thread' + (depth >= 3 ? ' deep' : '')}>
      {item.replies.map(reply => <Comment item={reply} key={reply.id} depth={depth + 1} reload={reload} change={change}/>)}
    </div>}
  </div>;
}

function updateVotes(items, id, patch) {
  return items.map(c => c.id === id ? { ...c, ...patch }
    : c.replies.length ? { ...c, replies: updateVotes(c.replies, id, patch) } : c);
}

export default function Discussion({ post, refreshPost }) {
  const { user } = useSite();
  const login = useLoginLink();
  const { hash } = useLocation();
  const thread = useResource('/comments/post/' + post.id, user?.id || 0, true);
  const loaded = !!thread.data;
  function refresh() {
    thread.reload();
    refreshPost();
  }

  useEffect(() => {
    if (!hash || !loaded) return;
    const target = document.getElementById(hash.slice(1)) || document.getElementById('comments');
    target?.scrollIntoView();
  }, [hash, loaded]);

  return <section className="panel discussion" id="comments">
    <h2>Комментарии <span>{post.commentCount}</span></h2>
    {user ? <CommentEditor postId={post.id} done={refresh}/>
      : <Link {...login} className="join-conversation"><MessageCircle size={19}/>Войдите, чтобы оставлять комментарии</Link>}
    {thread.error && <Failure error={thread.error} retry={refresh}/>}
    {thread.loading && !thread.data && <Loading/>}
    {thread.data?.length === 0 && <p className="no-comments">Комментариев пока нет. Начните обсуждение!</p>}
    {thread.data?.map(item => <Comment key={item.id} item={item} reload={refresh}
      change={(id, patch) => thread.mutate(list => updateVotes(list, id, patch))}/>)}
  </section>;
}
