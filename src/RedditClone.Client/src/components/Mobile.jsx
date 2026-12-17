import { createContext, useContext, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

const narrow = window.matchMedia('(max-width: 850px), (pointer: coarse) and (max-width: 1000px) and (max-height: 520px)');
const subscribe = callback => {
  narrow.addEventListener('change', callback);
  return () => narrow.removeEventListener('change', callback);
};
const isNarrow = () => narrow.matches;
export const useMobile = () => useSyncExternalStore(subscribe, isNarrow);

export const ActionTarget = createContext(null);

// Страница управляет своими действиями. На телефоне та же группа кнопок
// отображается над нижними вкладками, на компьютере остаётся внутри страницы.
export function PageActions({ children }) {
  const target = useContext(ActionTarget);
  return target ? createPortal(children, target) : children;
}

export function BottomSheet({ title, close, children }) {
  const ref = useRef(null);
  const start = useRef(null);
  useLayoutEffect(() => {
    const node = ref.current;
    node.showModal();
    node.querySelector('input[type=search]')?.focus({ preventScroll: true });
    return () => node.close();
  }, []);

  return <dialog ref={ref} className="bottom-sheet" aria-label={title}
    onCancel={e => { e.preventDefault(); close(); }}
    onClick={e => {
      if (e.target === ref.current || e.target.closest('a')) close();
    }}>
    <div>
      <div className="sheet-heading" onTouchStart={e => { start.current = e.touches[0].clientY; }}
        onTouchEnd={e => {
          if (start.current !== null && e.changedTouches[0].clientY - start.current > 55) close();
          start.current = null;
        }}>
        <h2>{title}</h2>
        <button type="button" className="icon-btn" onClick={close} aria-label="Закрыть"><X size={21}/></button>
      </div>
      {children}
    </div>
  </dialog>;
}
