import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, errorText } from '../api';
import { useSite } from '../site';
import { PageActions } from '../components/Mobile';
import { BackLink, Failure, InlineError, Loading } from '../components/UI';

export default function CommunityEditor() {
  const { id } = useParams();
  const { groups } = useSite();
  const group = groups.data?.find(g => g.id === Number(id));
  if (id && groups.error) return <Failure error={groups.error} retry={groups.reload}/>;
  if (id && !groups.data) return <Loading/>;
  if (id && !group?.isOwner) return <Failure error={group ? 'Только владелец может менять настройки.' : 'Сообщество не найдено.'}/>;
  return <Form key={id || 'new'} group={group}/>;
}

function Form({ group }) {
  const { groups, notify } = useSite();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const back = group ? '/communities/' + group.id : '/communities';

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setError('');
    const values = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    try {
      const { data } = group ? await api.put(back, values) : await api.post('/communities', values);
      groups.mutate(items => group ? items.map(item => item.id === group.id ? data : item) : [data, ...(items || [])]);
      groups.reload();
      navigate('/communities/' + data.id, { replace: true });
      notify(group ? 'Изменения сохранены' : 'Сообщество создано');
    } catch (error) { setError(errorText(error)); }
    finally { setBusy(false); }
  }
  return <div className="editor-wrap">
    <BackLink to={back}>{group ? 'К сообществу' : 'Все сообщества'}</BackLink>
    <form id="group-editor" className="panel editor" onSubmit={submit}>
      <h1>{group ? 'Настройки сообщества' : 'Создать сообщество'}</h1>
      <label>Короткое имя
        <span className="field-prefix"><span>r/</span><input name="name" required readOnly={!!group}
          pattern="[A-Za-z0-9_]{2,32}" maxLength={32} placeholder="webdev" defaultValue={group?.name || ''}/></span>
        <small>{group ? 'Короткое имя нельзя изменить.' : 'От 2 до 32 латинских букв, цифр или подчёркиваний.'}</small>
      </label>
      <label>Название<input name="title" className="input" required maxLength={80}
        placeholder="Веб-разработка" defaultValue={group?.title || ''}/></label>
      <label>Описание<textarea name="description" rows={3} className="input" maxLength={1000}
        placeholder="О чём здесь будут общаться?" defaultValue={group?.description || ''}/></label>
      <label>Правила<textarea name="rules" className="input" rows={5} maxLength={3000}
        placeholder="Расскажите, что важно знать участникам" defaultValue={group?.rules || ''}/></label>
      <InlineError error={error}/>
      <PageActions><div className="buttons form-actions">
        <Link to={back} className="btn quiet">Отмена</Link>
        <button form="group-editor" type="submit" className="btn primary" disabled={busy}>{busy ? 'Сохранение…' : group ? 'Сохранить' : 'Создать сообщество'}</button>
      </div></PageActions>
    </form>
  </div>;
}
