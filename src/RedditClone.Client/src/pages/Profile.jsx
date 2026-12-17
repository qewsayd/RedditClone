import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowBigUp, CalendarDays, Pencil, MessageCircle } from 'lucide-react';
import { api, errorText } from '../api';
import { useSite } from '../site';
import { PageActions } from '../components/Mobile';
import useResource from '../useResource';
import { Avatar, Blank, Dialog, Failure, InlineError, Loading, Time, postCount, commentCount } from '../components/UI';
import { CommunityList } from '../components/Layout';
import ImageField from '../components/ImageField';
import Gallery from '../components/Gallery';
import Feed from '../components/Feed';

function ProfileEditor({ profile, close, done }) {
  const [image, setImage] = useState(profile.avatarUrl || '');
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState('');
  async function submit(e) {
    e.preventDefault();
    if (reading || busy) return;
    const bio = new FormData(e.currentTarget).get('bio');
    setError('');
    setBusy(true);
    try {
      const { data } = await api.put('/users/me', { bio, avatarUrl: image || null });
      done(data);
    } catch (error) { setError(errorText(error)); }
    finally { setBusy(false); }
  }
  return <Dialog title="Редактировать профиль" close={close}>
    <form className="editor" onSubmit={submit}>
      <ImageField value={image} change={setImage} reading={reading} setReading={setReading}/>
      <label>О себе<textarea className="input" name="bio" defaultValue={profile.bio || ''} maxLength={500}
        rows={4} placeholder="Чем вы увлекаетесь?"/></label>
      <InlineError error={error}/>
      <div className="buttons">
        <button type="button" className="btn quiet" onClick={close}>Отмена</button>
        <button className="btn primary" disabled={busy || reading}>{busy ? 'Сохранение…' : 'Сохранить'}</button>
      </div>
    </form>
  </Dialog>;
}

function UserComments({ id }) {
  const comments = useResource('/users/' + id + '/comments', id, true);
  if (comments.error) return <Failure error={comments.error} retry={comments.reload}/>;
  if (!comments.data) return <Loading/>;
  if (comments.data.length === 0) return <Blank title="Комментариев пока нет" icon={MessageCircle}/>;
  return <div className="stack">
    {comments.data.map(comment => <article className="panel activity" key={comment.id}>
      <Link to={'/posts/' + comment.postId + '#comment-' + comment.id}>
        <div className="meta">{comment.communityTitle} · <Time date={comment.createdAt}/></div>
        <h3>{comment.postTitle}</h3>
        <p>{comment.content}</p>
      </Link>
      <Gallery item={comment} compact/>
      <small><ArrowBigUp size={17}/>{comment.score}</small>
    </article>)}
  </div>;
}

export default function Profile() {
  const { id } = useParams();
  const { user, setUser, notify, groups } = useSite();
  const [params, setParams] = useSearchParams();
  const comments = params.get('tab') === 'comments';
  const [editing, setEditing] = useState(false);
  const profile = useResource('/users/' + id, user?.id || 0, true);
  if (profile.error) return <Failure error={profile.error} retry={profile.reload}/>;
  if (!profile.data) return <Loading/>;
  const person = profile.data;
  const owned = groups.data?.filter(g => g.ownerId === person.id) || [];

  function saved(data) {
    profile.mutate(data);
    setUser({ id: data.id, username: data.username, avatarUrl: data.avatarUrl });
    setEditing(false);
    notify('Профиль обновлён');
    groups.reload();
  }
  return <div className="columns">
    <div className="stack">
      <section className="panel identity">
        <div className="cover profile-cover"/>
        <div className="identity-body">
          <div className="identity-top">
            <Avatar person={person} size={80}/>
            {person.isMe && <PageActions><button className="btn secondary small edit-profile"
              aria-label="Редактировать профиль" onClick={() => setEditing(true)}>
              <Pencil size={15}/><span>Редактировать профиль</span>
            </button></PageActions>}
          </div>
          <h1>{person.username}</h1>
          {person.bio && <p className="bio">{person.bio}</p>}
          <div className="profile-numbers">
            <b>{person.score} <span>рейтинг</span></b>
            <span>{postCount(person.postCount)}</span>
            <span>{commentCount(person.commentCount)}</span>
          </div>
        </div>
      </section>
      <PageActions><div className="profile-tabs">
        <button aria-pressed={!comments} onClick={() => setParams({})}>Посты</button>
        <button aria-pressed={comments} onClick={() => setParams({ tab:'comments' })}>Комментарии</button>
      </div></PageActions>
      {comments ? <UserComments id={id}/> : <Feed authorId={person.id} key={id} onDelete={profile.reload}/>}
      {editing && person.isMe && <ProfileEditor profile={person} close={() => setEditing(false)} done={saved}/>}
    </div>
    <aside className="rail">
      <section className="panel side-info">
        <h2>Профиль</h2>
        <small className="created"><CalendarDays size={16}/> На сайте с {new Date(person.createdAt).toLocaleDateString('ru-RU', {day:'numeric', month:'long', year:'numeric'})}</small>
        <p>Рейтинг складывается из оценок публикаций и комментариев.</p>
      </section>
      {owned.length > 0 && <section className="panel side-groups"><h2>Созданные сообщества</h2><CommunityList items={owned}/></section>}
    </aside>
  </div>;
}
