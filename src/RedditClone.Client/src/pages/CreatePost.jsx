import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api, errorText } from '../api';
import { useSite } from '../site';
import { PageActions } from '../components/Mobile';
import { BackLink, Blank, Failure, InlineError, Loading } from '../components/UI';
import ImageField from '../components/ImageField';

export default function PostEditor({ post }) {
  const { groups, notify } = useSite();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const initialGroup = post?.communityId || params.get('community') || '';
  const [communityId, setCommunityId] = useState(String(initialGroup));
  const [title, setTitle] = useState(post?.title || '');
  const [image, setImage] = useState(post?.imageUrl || '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const selected = groups.data?.find(group => String(group.id) === communityId);
  const back = post ? '/posts/' + post.id : initialGroup ? '/communities/' + initialGroup : '/';

  async function submit(event) {
    event.preventDefault();
    if (reading || busy || !title.trim() || !selected) return;
    const form = new FormData(event.currentTarget);
    const body = {
      title: title.trim(), communityId: selected.id, imageUrl: image || null,
      content: form.get('content').trim() || null, linkUrl: form.get('linkUrl').trim() || null
    };
    setBusy(true);
    setError('');
    try {
      const { data } = post ? await api.put('/posts/' + post.id, body) : await api.post('/posts', body);
      groups.reload();
      navigate('/posts/' + data.id, { replace: true });
      notify(post ? 'Изменения сохранены' : 'Публикация создана');
    } catch (error) { setError(errorText(error)); }
    finally { setBusy(false); }
  }

  if (groups.error && !groups.data) return <Failure error={groups.error} retry={groups.reload}/>;
  if (!groups.data) return <Loading/>;
  if (!groups.data.length) return <Blank title="Сначала создайте сообщество" to="/communities/create" label="Создать сообщество" />;
  return <div className="editor-wrap">
    <BackLink to={back}>{post ? 'К публикации' : initialGroup ? 'К сообществу' : 'К ленте'}</BackLink>
    <form id="post-editor" className="panel editor" onSubmit={submit}>
      <h1>{post ? 'Редактировать публикацию' : 'Новая публикация'}</h1>
      <label>Сообщество
        <select className="input" name="communityId" required value={communityId} disabled={!!post}
          onChange={event => setCommunityId(event.target.value)}>
          <option value="">Выберите сообщество</option>
          {groups.data.map(group => <option value={group.id} key={group.id}>{group.title}</option>)}
        </select>
      </label>
      {selected?.rules && <details className="notice">
        <summary>Правила сообщества</summary><p>{selected.rules}</p>
      </details>}
      <label>Заголовок
        <input className="input" name="title" value={title} onChange={event => setTitle(event.target.value)}
          required maxLength={200} placeholder="О чём ваш пост?"/>
      </label>
      <label>Текст
        <textarea className="input" name="content" maxLength={20000} rows={6}
          defaultValue={post?.content || ''} placeholder="Расскажите подробнее…"/>
      </label>
      <ImageField value={image} change={setImage} reading={reading} setReading={setReading}/>
      <label>Внешняя ссылка
        <input className="input" name="linkUrl" type="url" maxLength={2048} defaultValue={post?.linkUrl || ''} placeholder="https://…"/>
      </label>
      <InlineError error={error}/>
      <PageActions><div className="buttons form-actions">
        <Link className="btn quiet" to={back}>Отмена</Link>
        <button form="post-editor" type="submit" className="btn primary" disabled={!selected || !title.trim() || busy || reading}>
          {busy ? 'Сохранение…' : post ? 'Сохранить' : 'Опубликовать'}
        </button>
      </div></PageActions>
    </form>
  </div>;
}
