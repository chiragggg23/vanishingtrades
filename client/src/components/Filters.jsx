import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import s from './Filters.module.css';

/**
 * Search box that commits on submit (Enter or the button). With `suggest(q)` it becomes a
 * combobox: after 200 ms without typing it asks for spelling-tolerant suggestions; arrow keys
 * move through them, Enter picks one, Escape closes the list.
 */
export function SearchBox({ value, onSearch, label, placeholder, suggest }) {
  const { t } = useTranslation();
  const id = useId();
  const listId = `${id}-list`;
  const [q, setQ] = useState(value);
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const typed = useRef(false);
  useEffect(() => setQ(value), [value]);

  useEffect(() => {
    if (!suggest || !typed.current) return undefined;
    const text = q.trim();
    if (text.length < 2) {
      setItems([]);
      setOpen(false);
      return undefined;
    }
    let alive = true;
    const timer = setTimeout(() => {
      suggest(text)
        .then((list) => {
          if (!alive) return;
          setItems(list);
          setOpen(list.length > 0);
          setActive(-1);
        })
        .catch(() => alive && setOpen(false));
    }, 200);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [q, suggest]);

  const pick = (text) => {
    typed.current = false;
    setQ(text);
    setOpen(false);
    setActive(-1);
    onSearch(text);
  };
  const onKeyDown = (e) => {
    if (!open || !items.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => (a + 1) % items.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => (a <= 0 ? items.length - 1 : a - 1));
    } else if (e.key === 'Enter' && active >= 0) {
      e.preventDefault();
      pick(items[active].text);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      setActive(-1);
    }
  };
  const optionId = (i) => `${id}-opt-${i}`;
  const combo = suggest
    ? {
        role: 'combobox',
        'aria-autocomplete': 'list',
        'aria-expanded': open,
        'aria-controls': listId,
        'aria-activedescendant': open && active >= 0 ? optionId(active) : undefined,
        autoComplete: 'off',
        onKeyDown,
        onBlur: () => setTimeout(() => setOpen(false), 150),
      }
    : {};

  return (
    <form
      role="search"
      className={s.search}
      onSubmit={(e) => {
        e.preventDefault();
        setOpen(false);
        onSearch(q.trim());
      }}
    >
      <label htmlFor={id} className={s.label}>
        {label}
      </label>
      <div className={s.searchRow}>
        <div className={s.comboWrap}>
          <input
            id={id}
            type={suggest ? 'text' : 'search'}
            className="field-input"
            value={q}
            placeholder={placeholder}
            onChange={(e) => {
              typed.current = true;
              setQ(e.target.value);
            }}
            {...combo}
          />
          {suggest && (
            <ul
              id={listId}
              role="listbox"
              aria-label={t('search.suggestions')}
              className={s.listbox}
              hidden={!open}
            >
              {items.map((it, i) => (
                <li
                  key={`${it.kind}-${it.text}`}
                  id={optionId(i)}
                  role="option"
                  aria-selected={i === active}
                  className={i === active ? s.optionOn : s.option}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    pick(it.text);
                  }}
                >
                  <span>{it.text}</span>{' '}
                  <span className={s.kind}>{t(`search.kind.${it.kind}`)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <button type="submit" className={s.go}>
          {t('common.search')}
        </button>
      </div>
    </form>
  );
}

/** Labelled select that applies on change. options: [{value, label}] */
export function SelectFilter({ label, value, onChange, options, allLabel }) {
  const id = useId();
  return (
    <div className={s.field}>
      <label htmlFor={id} className={s.label}>
        {label}
      </label>
      <select
        id={id}
        className="field-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {allLabel !== undefined && <option value="">{allLabel}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/** The type-case drawer: a collapsible panel on small screens, a side rail on wide ones. */
export function FilterDrawer({ title, children, onClear, activeCount = 0 }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <aside className={s.drawer} aria-labelledby={`${id}-h`}>
      <div className={s.drawerHead}>
        <h2 id={`${id}-h`} className={s.drawerTitle}>
          {title}
          {activeCount > 0 && (
            <span className={s.count}>{t('filters.active', { count: activeCount })}</span>
          )}
        </h2>
        <button
          type="button"
          className={s.toggle}
          aria-expanded={open}
          aria-controls={`${id}-body`}
          onClick={() => setOpen((o) => !o)}
        >
          {open ? t('filters.hide') : t('filters.show')}
        </button>
      </div>
      <div id={`${id}-body`} className={`${s.body} ${open ? s.open : ''}`}>
        {children}
        {onClear && activeCount > 0 && (
          <button type="button" className={s.clear} onClick={onClear}>
            {t('filters.clear')}
          </button>
        )}
      </div>
    </aside>
  );
}
