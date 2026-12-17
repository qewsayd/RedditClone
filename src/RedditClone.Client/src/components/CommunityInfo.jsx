import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Pencil, ShieldCheck, UserPlus, X } from 'lucide-react';
import { api, errorText } from '../api';
import { useSite } from '../site';
import useResource from '../useResource';
import { Avatar, InlineError, Loading, Subscribe, subscribers } from './UI';

function Team({ group }) {
  const { confirm, notify } = useSite();
  const url = '/communities/' + group.id + '/moderators';
  const team = useResource(url, group.id, true);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function update(person) {
    if (busy) return;
    if (person && !await confirm('Снять права модератора?', person.username + ' больше не сможет удалять материалы участников.', 'Снять права')) return;
    setError('');
    setBusy(true);
    try {
      const { data } = person ? await api.delete(url + '/' + person.id) : await api.post(url, { username: name.trim() });
      team.mutate(data);
      setName('');
      notify(person ? 'Права модератора сняты' : 'Модератор назначен');
    } catch (error) { setError(errorText(error)); }
    finally { setBusy(false); }
  }
  return <section className="panel side-info">
    <h2><ShieldCheck size={19}/>Модерация</h2>
    {[group.owner, ...(team.data || [])].map(person => <div key={person.id} className="community-row">
      <Link to={'/users/' + person.id}><Avatar person={person} size={34}/>
        <div><b>{person.username}</b><small>{person.id === group.ownerId ? 'Владелец' : 'Модератор'}</small></div>
      </Link>
      {group.isOwner && person.id !== group.ownerId &&
        <button className="icon-btn" title="Снять права" aria-label={'Снять права с ' + person.username}
          onClick={() => update(person)} disabled={busy}><X size={17}/></button>}
    </div>)}
    {team.loading && !team.data && <Loading/>}
    {team.error && <button className="action-link" onClick={team.reload}>Загрузить модераторов ещё раз</button>}
    {group.isOwner && <form className="assign" onSubmit={e => { e.preventDefault(); update(null); }}>
      <label htmlFor="moderator">Назначить модератора</label>
      <div>
        <input id="moderator" className="input" placeholder="Имя пользователя" maxLength={33} value={name}
          onChange={e => setName(e.target.value)} />
        <button className="icon-btn" disabled={busy || !name.trim()} title="Назначить" aria-label="Назначить модератора"><UserPlus size={18}/></button>
      </div>
      <small>Сможет удалять посты и комментарии в этом сообществе.</small>
      <InlineError error={error}/>
    </form>}
  </section>;
}

export default function CommunityInfo({ group, compact = false }) {
  return <>
    {!compact && <section className="panel side-info">
      <Link className="group-link" to={'/communities/' + group.id}><Avatar group={group}/><b>{group.title}</b></Link>
      {group.description && <p>{group.description}</p>}
      <small>{subscribers(group.subscriberCount)}</small>
      <Subscribe group={group}/>
    </section>}
    <section className="panel side-info">
      <div className="row-between">
        <h2>Правила сообщества</h2>
        {group.isOwner && <Link className="icon-btn" aria-label="Редактировать правила"
          to={'/communities/' + group.id + '/edit'}><Pencil size={16}/></Link>}
      </div>
      {group.rules ? <p className="rules">{group.rules}</p> : <p>Владелец пока не добавил правила.</p>}
      <small className="created"><CalendarDays size={15}/>Создано {new Date(group.createdAt).toLocaleDateString('ru-RU', {day:'numeric', month:'long', year:'numeric'})}</small>
    </section>
    <Team group={group}/>
  </>;
}
