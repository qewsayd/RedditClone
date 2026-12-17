import { useState } from 'react';
import { NavLink, useSearchParams } from 'react-router-dom';
import { ArrowDown, Bookmark, ChevronUp, Home, ListFilter, Rss, Clock3, Flame, RefreshCw, Search, UsersRound } from 'lucide-react';
import { useSite } from '../site';
import useResource from '../useResource';
import PostCard from './PostCard';
import { BottomSheet, PageActions, useMobile } from './Mobile';
import { Blank, Failure, Loading } from './UI';

function EmptyFeed({ mode, query, groupId, authorId }) {
  if (query) return <Blank title="Постов не найдено" text="Попробуйте сократить запрос или изменить формулировку." icon={Search}/>;
  if (mode === 'saved') return <Blank title="Здесь появятся сохранённые посты"
    text="Нажмите на закладку под публикацией, чтобы вернуться к ней позже."
    icon={Bookmark} to="/" label="Перейти к ленте" />;
  if (mode === 'subscribed') return <Blank title="В подписках пока пусто"
    text="Подпишитесь на интересные сообщества. Их новые публикации будут появляться здесь."
    icon={UsersRound} to="/communities" label="Выбрать сообщества" />;
  if (authorId) return <Blank title="Публикаций пока нет" />;
  return <Blank title="Пока нет публикаций" text="Начните первое обсуждение."
    to={'/posts/create' + (groupId ? '?community=' + groupId : '')} label="Создать пост" />;
}

export default function Feed({ mode = 'all', heading, groupId, authorId, query, onDelete }) {
  const { groups, user } = useSite();
  const [params, setParams] = useSearchParams();
  const mobile = useMobile();
  const [tools, setTools] = useState('');
  const [visible, setVisible] = useState(12);
  const sort = params.get('sort') === 'popular' ? 'popular' : 'new';
  const filters = new URLSearchParams({ sort, feed: mode });
  if (groupId) filters.set('communityId', groupId);
  if (authorId) filters.set('authorId', authorId);
  if (query) filters.set('q', query);
  const memberships = mode === 'subscribed' ? groups.data?.filter(g => g.isSubscribed).map(g => g.id).join(',') : '';
  const posts = useResource('/posts?' + filters, [user?.id, memberships].join('/'), true);

  function choose(sortKey) {
    setTools('');
    if (sort === sortKey) return;
    const updated = new URLSearchParams(params);
    if (sortKey === 'new') updated.delete('sort');
    else updated.set('sort', sortKey);
    setVisible(12);
    setParams(updated, { replace: true });
  }
  function change(id, data) {
    posts.mutate(list => {
      if (mode === 'saved' && data.isSaved === false) return list.filter(p => p.id !== id);
      const updated = list.map(p => p.id === id ? { ...p, ...data } : p);
      if (sort === 'popular' && data.score !== undefined) {
        updated.sort((a, b) => b.score - a.score || Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.id - a.id);
      }
      return updated;
    });
  }

  const sortButtons = <div className="sorting" aria-label="Сортировка" role="group">
    <button aria-pressed={sort === 'new'} onClick={() => choose('new')}><Clock3 size={16}/>Новые</button>
    <button aria-pressed={sort === 'popular'} onClick={() => choose('popular')}><Flame size={17}/>Популярные</button>
  </div>;
  const refresh = <button className="icon-btn refresh" onClick={() => { posts.reload(); setTools(''); }}
    disabled={posts.loading} aria-label="Обновить ленту" title="Обновить">
    <RefreshCw className={posts.loading ? 'spin' : ''} size={17}/>
  </button>;
  const compact = mobile && (groupId || authorId);

  return <section className="feed">
    <div className={'feed-controls' + (heading === 'Главная' ? ' home-controls' : '')}>
      {heading ? <h1>{heading}</h1> : <h2>Публикации</h2>}
      <PageActions>
        {compact ? <button className={'icon-btn filter' + (sort === 'popular' ? ' active' : '')}
          aria-label="Сортировка публикаций" aria-haspopup="dialog" onClick={() => setTools('sort')}>
          <ListFilter size={21}/>
        </button> : <>
          {mobile && <button className="choose-feed" aria-haspopup="dialog" onClick={() => setTools('feeds')}>
            Ленты<ChevronUp size={16}/>
          </button>}
          {sortButtons}
          {refresh}
        </>}
      </PageActions>
    </div>
    {mobile && tools && <BottomSheet title={tools === 'feeds' ? 'Ленты' : 'Публикации'} close={() => setTools('')}>
      {tools === 'feeds' ? <div className="sheet-items">
        <NavLink to="/" end><Home size={21}/>Главная</NavLink>
        <NavLink to="/subscriptions"><Rss size={21}/>Подписки</NavLink>
        <NavLink to="/saved"><Bookmark size={21}/>Сохранённое</NavLink>
      </div> : <div className="sheet-sorting">{sortButtons}{refresh}</div>}
    </BottomSheet>}
    {posts.error && <Failure error={posts.error} retry={posts.reload}/>}
    {!posts.data && posts.loading && <Loading text="Загрузка публикаций…" />}
    {posts.data?.length === 0 && !posts.error && <EmptyFeed mode={mode} query={query} groupId={groupId} authorId={authorId}/>}
    {posts.data?.slice(0, visible).map(post => <PostCard key={post.id} post={post}
      change={patch => change(post.id, patch)}
      deleted={() => {
        posts.mutate(items => items.filter(p => p.id !== post.id));
        onDelete?.();
      }} />)}
    {posts.data?.length > visible && <button className="btn secondary load-more" onClick={() => setVisible(v => v + 12)}>
      <ArrowDown size={17}/>Показать ещё
    </button>}
  </section>;
}
