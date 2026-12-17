import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Check, X } from 'lucide-react';
import { api, errorText } from './api';
import useResource from './useResource';

const Site = createContext(null);
export const useSite = () => useContext(Site);

export function useLoginLink() {
  const { pathname, search, hash } = useLocation();
  return { to: '/login', state: { from: pathname + search + hash } };
}

function readUser() {
  const id = Number(localStorage.getItem('userId'));
  const username = localStorage.getItem('username');
  return id && username && localStorage.getItem('token') ? { id, username } : null;
}

function clearLogin() {
  for (const key of ['token', 'username', 'userId']) localStorage.removeItem(key);
}

export function SiteProvider({ children }) {
  const [user, setUser] = useState(readUser);
  const [notice, setNotice] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'light');
  const [subscriptionBusy, setSubscriptionBusy] = useState(new Set());
  const timer = useRef(null);
  const navigate = useNavigate();
  const groups = useResource('/communities', user?.id || 0, true);

  const notify = useCallback((text, error = false) => {
    clearTimeout(timer.current);
    setNotice({ text, error });
    timer.current = setTimeout(() => setNotice(null), error ? 4800 : 2800);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    if (!window.EventSource) return;
    let live, refresh;
    let connected = false;
    const start = setTimeout(() => {
      live = new EventSource('/api/updates');
      live.onmessage = ({ data }) => {
        if (data === 'connected' && !connected) {
          connected = true;
          return;
        }
        // Объединяем серию быстрых голосов в одно обновление открытого раздела.
        if (refresh) return;
        refresh = setTimeout(() => {
          refresh = null;
          window.dispatchEvent(new Event('site:changed'));
        }, 200);
      };
    }, 0);
    return () => {
      clearTimeout(start);
      clearTimeout(refresh);
      live?.close();
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name=theme-color]').content = theme === 'dark' ? '#1b1d23' : '#ffffff';
    localStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    const expire = () => {
      clearLogin();
      setUser(null);
      notify('Сессия закончилась. Войдите снова.', true);
    };
    const sync = event => {
      if (!event.key || ['token', 'username', 'userId'].includes(event.key)) setUser(readUser());
    };
    window.addEventListener('session-expired', expire);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('session-expired', expire);
      window.removeEventListener('storage', sync);
    };
  }, [notify]);

  useEffect(() => {
    if (!user?.id) return;
    const controller = new AbortController();
    api.get('/auth/me', { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) setUser(data);
    }).catch(() => { /* Недействительную сессию обрабатывает перехватчик API. */ });
    return () => controller.abort();
  }, [user?.id]);

  function logIn({ token, username, userId }) {
    localStorage.setItem('username', username);
    localStorage.setItem('userId', String(userId));
    localStorage.setItem('token', token);
    setUser({ id: userId, username });
  }

  function logOut() {
    clearLogin();
    setUser(null);
    navigate('/');
    notify('Вы вышли из аккаунта');
  }

  async function subscribe(group) {
    if (!user || subscriptionBusy.has(group.id)) return;
    setSubscriptionBusy(old => new Set(old).add(group.id));
    try {
      const { data } = await api.post('/communities/' + group.id + '/subscribe');
      groups.mutate(all => all?.map(item => item.id === group.id
        ? { ...item, isSubscribed: data.subscribed, subscriberCount: data.subscriberCount } : item));
      notify((data.subscribed ? 'Вы подписались на «' : 'Вы отписались от «') + group.title + '»');
    } catch (error) {
      notify(errorText(error), true);
    } finally {
      setSubscriptionBusy(old => {
        const next = new Set(old);
        next.delete(group.id);
        return next;
      });
    }
  }

  const confirm = useCallback((title, text, label = 'Удалить') => new Promise(resolve => {
    setDialog({ title, text, label, resolve });
  }), []);
  function answer(value) {
    dialog.resolve(value);
    setDialog(null);
  }
  return (
    <Site.Provider value={{
      user, setUser, logIn, logOut, groups, subscribe, subscriptionBusy, notify, confirm,
      theme, toggleTheme: () => setTheme(theme === 'dark' ? 'light' : 'dark')
    }}>
      {children}
      {notice && <div role="status" className={'toast' + (notice.error ? ' danger' : '')}>
        {notice.error ? <AlertCircle size={19} /> : <Check size={19} />}
        <span>{notice.text}</span>
        <button aria-label="Закрыть уведомление" onClick={() => setNotice(null)}><X size={16} /></button>
      </div>}
      {dialog && <ConfirmDialog info={dialog} answer={answer} />}
    </Site.Provider>
  );
}

function ConfirmDialog({ info, answer }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby="confirm-title" className="dialog"
      onCancel={event => { event.preventDefault(); answer(false); }}
      onClick={event => { if (event.target === ref.current) answer(false); }}>
      <div>
        <h2 id="confirm-title">{info.title}</h2>
        <p>{info.text}</p>
        <div className="buttons">
          <button className="btn muted" onClick={() => answer(false)}>Отмена</button>
          <button className="btn destructive" onClick={() => answer(true)}>{info.label}</button>
        </div>
      </div>
    </dialog>
  );
}
