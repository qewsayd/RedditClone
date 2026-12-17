import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useSite } from '../site';
import { api, errorText } from '../api';
import { InlineError } from './UI';
import { PageActions, useMobile } from './Mobile';

export default function AuthForm({ register = false }) {
  const { logIn, notify } = useSite();
  const mobile = useMobile();
  const { state } = useLocation();
  const navigate = useNavigate();
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const username = values.username.trim();
    const password = values.password;
    setError('');
    if (!username || !password.trim()) return setError('Введите имя пользователя и пароль.');
    if (register && values.confirm !== password) return setError('Пароли не совпадают.');
    setBusy(true);
    let created = false;
    try {
      if (register) {
        await api.post('/auth/register', { username, password, email: values.email.trim() });
        created = true;
      }
      const { data } = await api.post('/auth/login', { username, password });
      logIn(data);
      const path = /^\/(?![\/\\])/.test(state?.from || '') ? state.from : '/';
      navigate(path, { replace: true });
      notify(register ? 'Аккаунт создан' : 'Вы вошли в аккаунт');
    } catch (error) {
      if (created) {
        navigate('/login', { state, replace: true });
        notify('Аккаунт создан. Войдите с новым паролем.');
      } else setError(errorText(error));
    } finally { setBusy(false); }
  }

  return <section className="auth-wrap">
    <form id="auth-form" className="panel editor auth" onSubmit={submit}>
      <img src="/mark.svg" width="49" height="49" alt=""/>
      <h1>{register ? 'Регистрация' : 'Вход в аккаунт'}</h1>
      <label>Имя пользователя
        <input className="input" autoComplete="username" name="username" required maxLength={register ? 32 : 254} placeholder="Ваше имя на сайте"/>
        {register && <small>От 2 до 32 символов. Можно использовать буквы, цифры, точку, дефис и подчёркивание.</small>}
      </label>
      {register && <label>Электронная почта
        <input className="input" autoComplete="email" name="email" type="email" maxLength={254} required placeholder="name@example.com"/>
      </label>}
      <label>Пароль
        <span className="password-field">
          <input className="input" autoComplete={register ? 'new-password' : 'current-password'} name="password"
            type={visible ? 'text' : 'password'} required minLength={register ? 6 : 1}
            placeholder={register ? 'Не менее 6 символов' : 'Введите пароль'}/>
          <button type="button" className="icon-btn" aria-label={visible ? 'Скрыть пароль' : 'Показать пароль'} onClick={() => setVisible(v => !v)}>
            {visible ? <EyeOff size={19}/> : <Eye size={19}/>}
          </button>
        </span>
      </label>
      {register && <label>Повторите пароль
        <input className="input" name="confirm" type={visible ? 'text' : 'password'} autoComplete="new-password" required placeholder="Ещё раз"/>
      </label>}
      <InlineError error={error}/>
      <PageActions>
      {mobile && <Link className="btn quiet" to={register ? '/login' : '/register'} state={state} replace>
        {register ? 'Войти' : 'Регистрация'}
      </Link>}
      <button className="btn primary" form="auth-form" type="submit" disabled={busy}>
        {busy ? 'Подождите…' : register ? 'Зарегистрироваться' : 'Войти'}
      </button>
      </PageActions>
      {!mobile && <p className="auth-alternative">
        {register ? 'Есть аккаунт? ' : 'Нет аккаунта? '}
        <Link className="action-link" to={register ? '/login' : '/register'} state={state} replace>
          {register ? 'Войти' : 'Зарегистрироваться'}
        </Link>
      </p>}
    </form>
  </section>;
}
