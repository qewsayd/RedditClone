import { useSearchParams } from 'react-router-dom';
import { useSite } from '../site';
import { Blank } from '../components/UI';
import { CommunityList, SideRail } from '../components/Layout';
import Feed from '../components/Feed';

const titles = { all: 'Главная', subscribed: 'Подписки', saved: 'Сохранённое' };

export default function Home({ mode = 'all' }) {
  const [params] = useSearchParams();
  const { groups } = useSite();
  const query = mode === 'search' ? params.get('q')?.trim() : '';
  const term = query?.toLowerCase();
  const matches = term && groups.data?.filter(group =>
    [group.name, group.title, group.description].some(name => name?.toLowerCase().includes(term)));
  if (mode === 'search' && !query) return <Blank title="Введите запрос в строку поиска" />;

  return <div className="columns">
    <div className="stack">
      {query && <h1 className="search-title">Поиск по запросу «{query}»</h1>}
      {matches?.length > 0 && <section className="panel side-groups">
        <h2>Сообщества</h2><CommunityList items={matches}/>
      </section>}
      <Feed key={mode + query} mode={query ? 'all' : mode} heading={titles[mode]} query={query}/>
    </div>
    <SideRail/>
  </div>;
}
