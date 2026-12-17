import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { useSite } from '../site';
import { PageActions, useMobile } from '../components/Mobile';
import { Avatar, Blank, Failure, Loading, Subscribe, postCount, subscribers } from '../components/UI';

export default function Communities() {
  const { groups, user } = useSite();
  const mobile = useMobile();
  const [query, setQuery] = useState('');
  const [onlyMine, setOnlyMine] = useState(false);
  if (groups.error) return <Failure error={groups.error} retry={groups.reload}/>;
  if (!groups.data) return <Loading/>;
  const term = query.trim().toLowerCase();
  const filtered = groups.data.filter(group =>
    (!onlyMine || group.isSubscribed || group.canModerate) &&
    [group.name, group.title, group.description].some(field => field?.toLowerCase().includes(term)));
  return <div className="stack">
    <div className="row-between heading-row">
      <h1>Сообщества</h1>
      {!mobile && <Link to="/communities/create" className="btn primary"><Plus size={19}/>Создать сообщество</Link>}
    </div>
    <PageActions><div className="directory-controls">
      <label className="search"><Search size={18}/><input aria-label="Найти сообщество" type="search" value={query}
        onChange={e => setQuery(e.target.value)} placeholder="Найти сообщество"/></label>
      {user && (mobile ? <button className="mine-toggle" aria-pressed={onlyMine} onClick={() => setOnlyMine(value => !value)}>
        Мои
      </button> : <div className="sorting">
        <button aria-pressed={!onlyMine} onClick={() => setOnlyMine(false)}>Все</button>
        <button aria-pressed={onlyMine} onClick={() => setOnlyMine(true)}>Мои сообщества</button>
      </div>)}
    </div></PageActions>
    {filtered.length ? <div className="directory">
      {filtered.map(group => <article className="panel group-card" key={group.id}>
        <Link to={'/communities/' + group.id}>
          <div className="group-link"><Avatar group={group} size={46}/>
            <div><h2>{group.title}</h2><small>r/{group.name}{group.isOwner ? ' · Вы владелец' : group.canModerate ? ' · Вы модератор' : ''}</small></div>
          </div>
          <p>{group.description || 'У этого сообщества пока нет описания.'}</p>
        </Link>
        <footer><small>{subscribers(group.subscriberCount)} · {postCount(group.postCount)}</small><Subscribe group={group}/></footer>
      </article>)}
    </div> : <Blank title={onlyMine && !term ? 'Пока нет своих сообществ' : 'Ничего не найдено'}
      text={onlyMine && !term ? 'Выберите группу из общего списка или создайте свою.' : 'Попробуйте другое название.'}/>}
  </div>;
}
