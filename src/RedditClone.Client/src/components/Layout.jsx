import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Bookmark, ChevronDown, Compass, Home, LogOut, Menu as Bars, Moon, Plus, Rss,
  Search, Sun, UserRound, UsersRound, X, ChevronRight, SquarePen } from 'lucide-react';
import { useLoginLink, useSite } from '../site';
import { Avatar, Menu, Subscribe, subscribers } from './UI';
import { ActionTarget, BottomSheet, useMobile } from './Mobile';

function SearchBox({ close }) {
  const [params] = useSearchParams();
  const urlQuery = params.get('q') || '';
  const [query, setQuery] = useState(urlQuery);
  const input = useRef(null);
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => { setQuery(urlQuery); }, [urlQuery, pathname]);
  useEffect(() => {
    if (close) return;
    function focus(event) {
      if (event.key !== '/' || event.ctrlKey || event.altKey || event.metaKey ||
        event.target.closest('input, textarea, select, [contenteditable], dialog')) return;
      event.preventDefault();
      input.current?.focus();
    }
    document.addEventListener('keydown', focus);
    return () => document.removeEventListener('keydown', focus);
  }, [close]);

  function submit(e) {
    e.preventDefault();
    const text = query.trim();
    if (text) navigate('/search?q=' + encodeURIComponent(text));
    else if (pathname === '/search') navigate('/');
    input.current?.blur();
    close?.();
  }

  return <form role="search" className="search" onSubmit={submit}>
    <Search size={20} aria-hidden="true" />
    <input ref={input} type={close ? "search" : "text"} enterKeyHint="search" placeholder={close ? "Посты и сообщества" : "Поиск постов и сообществ"} aria-label="Поиск постов и сообществ"
      maxLength={120} value={query} onChange={event => setQuery(event.target.value)}
      onKeyDown={e => { if (e.key === 'Escape') { setQuery(urlQuery); input.current.blur(); } }} />
    {query ? <button type="button" className="icon-btn" aria-label="Очистить поиск" onClick={() => {
      setQuery('');
      if (!close && pathname === '/search') navigate('/');
      input.current.focus();
    }}><X size={17} /></button> : !close && <kbd>/</kbd>}
    {close && <button className="btn primary" type="submit" disabled={!query.trim()}>Найти</button>}
  </form>;
}

function UserActions() {
  const { user, logOut } = useSite();
  const login = useLoginLink();
  const { pathname, state } = useLocation();
  if (user) return <div className="signed-actions">
    <Menu className="account" label="Меню профиля"
      button={<><Avatar person={user} size={36}/><b>{user.username}</b><ChevronDown size={16}/></>}>
    <Link to={'/users/' + user.id}><UserRound size={17}/>Мой профиль</Link>
    <Link to="/saved"><Bookmark size={17}/>Сохранённое</Link>
    <button onClick={logOut}><LogOut size={17}/>Выйти</button>
  </Menu></div>;
  const inAuth = ['/login', '/register'].includes(pathname);
  return <div className="header-buttons">
    <Link className="btn quiet" to="/login" state={inAuth ? state : login.state}>Войти</Link>
    <Link className="btn primary register-link" to="/register" state={inAuth ? state : login.state}>Регистрация</Link>
  </div>;
}

const navigation = [
  ['/', Home, 'Главная'], ['/subscriptions', Rss, 'Подписки'],
  ['/saved', Bookmark, 'Сохранённое'], ['/communities', Compass, 'Сообщества']
];

function Navigation() {
  const { user, groups } = useSite();
  const mine = (groups.data || []).filter(g => g.isSubscribed || g.canModerate);
  return <>
    <nav aria-label="Разделы сайта" className="nav-links">
      {navigation.map(([to, Icon, text]) => <NavLink key={to} to={to} end={to === '/'}>
        <Icon size={20} />{text}
      </NavLink>)}
    </nav>
    <Link to="/posts/create" className="btn primary new-post"><Plus size={20}/>Создать пост</Link>
    {user && mine.length > 0 && <div className="mine">
      <h3>Мои сообщества</h3>
      {mine.map(group => <Link key={group.id} to={'/communities/' + group.id}>
        <Avatar group={group} size={27}/><span>{group.title}</span>
      </Link>)}
    </div>}
    <div className="sidebar-bottom">
      <ThemeSwitch/>
    </div>
  </>;
}

export function CommunityList({ items }) {
  return <div className="community-list">
    {items.map(group => <div key={group.id} className="community-row">
      <Link to={'/communities/' + group.id}>
        <Avatar group={group} size={39}/>
        <div><b>{group.title}</b><small>{subscribers(group.subscriberCount)}</small></div>
      </Link>
      <Subscribe group={group} compact />
    </div>)}
  </div>;
}

export function SideRail() {
  const { groups } = useSite();
  const popular = [...(groups.data || [])]
    .sort((a, b) => b.subscriberCount - a.subscriberCount || b.postCount - a.postCount)
    .slice(0, 5);
  return <aside className="rail">
    {popular.length > 0 && <section className="panel side-groups">
      <div className="row-between">
        <h2>Сообщества</h2>
        <Link className="action-link" to="/communities">Все <ArrowRight size={15}/></Link>
      </div>
      <CommunityList items={popular}/>
    </section>}
    <section className="callout panel">
      <img src="/groups.svg" alt="" />
      <h2>Своя тема?</h2>
      <p>Создайте сообщество и соберите тех, кто разделяет ваши интересы.</p>
      <Link to="/communities/create" className="btn secondary"><Plus size={17}/>Создать сообщество</Link>
    </section>
  </aside>;
}

function ThemeSwitch() {
  const { theme, toggleTheme } = useSite();
  return <button className="theme" role="switch" aria-checked={theme === 'dark'} onClick={toggleTheme}>
    {theme === 'dark' ? <Sun size={19}/> : <Moon size={19}/>}Тёмная тема<span className="switch" />
  </button>;
}

function AccountPanel({ close }) {
  const { user, logOut, groups } = useSite();
  const { pathname, state } = useLocation();
  const login = useLoginLink();
  const destination = ['/login', '/register'].includes(pathname) ? state : login.state;
  const mine = groups.data?.filter(g => g.isSubscribed || g.canModerate) || [];
  return <>
    {user ? <Link className="panel-account" to={'/users/' + user.id}>
      <Avatar person={user} size={44}/><span><b>{user.username}</b><small>Мой профиль</small></span><ChevronRight size={19}/>
    </Link> : <div className="panel-login">
      <Link to="/login" state={destination} className="btn muted">Войти</Link>
      <Link to="/register" state={destination} className="btn primary">Регистрация</Link>
    </div>}
    <div className="sheet-items">
      <Link to="/subscriptions"><Rss size={20}/>Подписки</Link>
      <Link to="/saved"><Bookmark size={20}/>Сохранённое</Link>
      <ThemeSwitch/>
      {user && <button className="red" onClick={() => { close(); logOut(); }}><LogOut size={20}/>Выйти</button>}
    </div>
    {user && mine.length > 0 && <div className="mine">
      <h3>Мои сообщества</h3>
      {mine.map(group => <Link key={group.id} to={'/communities/' + group.id}>
        <Avatar group={group} size={28}/><span>{group.title}</span>
      </Link>)}
    </div>}
  </>;
}

function MobileNav({ setTarget }) {
  const { user } = useSite();
  const { pathname, key } = useLocation();
  const [panel, setPanel] = useState('');
  const dock = useRef(null);
  const close = () => setPanel('');
  const group = pathname.match(/^\/communities\/(\d+)$/)?.[1];
  const inAccount = /^\/(login|register|users|profile|saved|subscriptions)(\/|$)/.test(pathname);
  const creating = pathname.endsWith('/create');
  const current = panel || (creating ? 'create' : pathname === '/search' ? 'search' :
    pathname.startsWith('/communities') ? 'communities' : inAccount ? 'account' : 'home');

  useEffect(() => { setPanel(''); }, [key]);
  useEffect(() => {
    function focusSearch(e) {
      if (e.key !== '/' || e.ctrlKey || e.altKey || e.metaKey || document.querySelector('dialog[open]') ||
          e.target.closest('input,textarea,select,[contenteditable]')) return;
      e.preventDefault();
      setPanel('search');
    }
    document.addEventListener('keydown', focusSearch);
    return () => document.removeEventListener('keydown', focusSearch);
  }, []);

  useLayoutEffect(() => {
    const root = document.documentElement;
    const viewport = window.visualViewport;
    const updateSize = () => root.style.setProperty('--dock-height', dock.current.offsetHeight + 'px');
    // Высота панели меняется в формах, лентах и при повороте телефона.
    const observer = new ResizeObserver(updateSize);
    observer.observe(dock.current);
    updateSize();
    function keyboard() {
      const covered = viewport && viewport.scale === 1
        ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop) : 0;
      root.style.setProperty('--keyboard-gap', covered > 100 ? covered + 'px' : '0px');
    }
    viewport?.addEventListener('resize', keyboard);
    viewport?.addEventListener('scroll', keyboard);
    return () => {
      observer.disconnect();
      viewport?.removeEventListener('resize', keyboard);
      viewport?.removeEventListener('scroll', keyboard);
      root.style.removeProperty('--dock-height');
      root.style.removeProperty('--keyboard-gap');
    };
  }, []);

  const selected = id => current === id ? 'selected' : '';
  const tab = id => ({
    className: selected(id), 'aria-expanded': panel === id, 'aria-haspopup': 'dialog',
    onClick: () => setPanel(id)
  });
  const labels = { search: 'Поиск', create: 'Создать', account: user ? 'Профиль' : 'Меню' };
  return <>
    <footer ref={dock} className="mobile-dock">
      <div className="dock-tools" ref={setTarget}/>
      <nav className="mobile-nav" aria-label="Основная навигация">
        <Link to="/" className={selected('home')} aria-current={pathname === '/' ? 'page' : undefined}
          onClick={() => window.scrollTo(0, 0)}><Home size={23}/><span>Главная</span></Link>
        <button {...tab('search')}><Search size={23}/><span>Поиск</span></button>
        <button {...tab('create')} className={'compose ' + selected('create')}>
          <span className="compose-icon"><Plus size={27}/></span><span>Создать</span>
        </button>
        <Link to="/communities" className={selected('communities')} aria-current={pathname === '/communities' ? 'page' : undefined}
          onClick={() => window.scrollTo(0, 0)}><UsersRound size={24}/><span>Сообщества</span></Link>
        <button {...tab('account')} aria-label={user ? 'Меню профиля' : 'Меню'}>
          {user ? <Avatar person={user} size={25}/> : <Bars size={24}/>}<span>{labels.account}</span>
        </button>
      </nav>
    </footer>
    {panel && <BottomSheet title={labels[panel]} close={close}>
      {panel === 'search' && <SearchBox close={close}/>}
      {panel === 'create' && <div className="sheet-items create-items">
        <Link to={'/posts/create' + (group ? '?community=' + group : '')}>
          <span className="sheet-icon"><SquarePen size={21}/></span>Создать пост<ChevronRight size={19}/>
        </Link>
        <Link to="/communities/create">
          <span className="sheet-icon"><UsersRound size={22}/></span>Создать сообщество<ChevronRight size={19}/>
        </Link>
      </div>}
      {panel === 'account' && <AccountPanel close={close}/>}
    </BottomSheet>}
  </>;
}

function Brand() {
  return <><img src="/mark.svg" alt="" width="39" height="39"/><span>Reddit<span>Clone</span></span></>;
}

export default function Layout({ children }) {
  const mobile = useMobile();
  const [target, setTarget] = useState(null);
  const location = useLocation();
  useEffect(() => {
    if (!location.hash) window.scrollTo(0, 0);
  }, [location.pathname, location.search, location.hash]);

  return <>
    <a className="skip" href="#content">Перейти к содержимому</a>
    {mobile ? location.pathname === '/' && <header className="brand phone-brand"><Brand/></header> :
      <header className="top">
        <div className="shell">
          <div className="brand-group">
            <Link className="brand" to="/" aria-label="RedditClone, главная"><Brand/></Link>
          </div>
          <SearchBox/>
          <UserActions/>
        </div>
      </header>}
    <div className="shell body-grid">
      {!mobile && <aside className="sidebar"><Navigation/></aside>}
      <main id="content"><ActionTarget.Provider value={mobile ? target : null}>{children}</ActionTarget.Provider></main>
    </div>
    {mobile && <MobileNav setTarget={setTarget}/>}
  </>;
}
