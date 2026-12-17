import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';

// Привязываем ответ к адресу и аккаунту. При быстрой смене вкладки старый запрос
// не должен заменить свежую ленту или показать чужие персональные отметки.
export default function useResource(url, scope = '', refreshOnFocus = false) {
  const key = scope + ':' + url;
  const [record, setRecord] = useState({});
  const [revision, setRevision] = useState(0);
  const sequence = useRef(0);
  const reload = useCallback(() => setRevision(x => x + 1), []);
  const mutate = useCallback(update => {
    sequence.current++;
    setRecord(old => old.key !== key ? old : {
      key, data: typeof update === 'function' ? update(old.data) : update
    });
  }, [key]);

  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    const id = ++sequence.current;
    setRecord(old => ({ key, loading: true, data: old.key === key ? old.data : undefined }));
    api.get(url, { signal: controller.signal }).then(({ data }) => {
      if (sequence.current === id) setRecord({ key, data });
    }).catch(error => {
      if (!controller.signal.aborted && sequence.current === id) {
        setRecord(old => ({ key, error, data: old.data }));
      }
    });
    return () => controller.abort();
  }, [key, url, revision]);

  useEffect(() => {
    if (!refreshOnFocus || !url) return;
    window.addEventListener('focus', reload);
    window.addEventListener('site:changed', reload);
    return () => {
      window.removeEventListener('focus', reload);
      window.removeEventListener('site:changed', reload);
    };
  }, [refreshOnFocus, url, reload]);

  const result = record.key === key ? record : { loading: !!url };
  return { ...result, loading: !!result.loading, reload, mutate };
}
