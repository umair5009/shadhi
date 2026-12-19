import { Fragment, useEffect, useId, useState } from 'react';
import clsx from 'clsx';
import { ArrowRightLeft, Check, Search, X } from 'lucide-react';
import { useMoney } from '@/lib/hooks';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Segmented } from '@/components/ui/Controls';
import { Spinner } from '@/components/ui/Feedback';
import { MoneyInput } from '@/components/form/Field';
import { useAllDishes } from './queries';
import { searchByCategory } from './dishFilters';

const ADD_AS = [
  { value: 'included', label: 'Included' },
  { value: 'optional', label: 'Optional extra' },
];

/**
 * Searchable multi-select for the dishes of a package; chosen dishes are listed underneath as chips.
 * @param {{ selection: { id: string, name: string, price: number, isOptional: boolean, extraPrice: number }[], onChange: (selection: object[]) => void }} props
 */
export function DishPicker({ selection, onChange }) {
  const [addAs, setAddAs] = useState('included');
  const included = selection.filter((entry) => !entry.isOptional);
  const optional = selection.filter((entry) => entry.isOptional);

  const remove = (id) => onChange(selection.filter((entry) => entry.id !== id));
  const update = (id, changes) => onChange(selection.map((entry) => (entry.id === id ? { ...entry, ...changes } : entry)));
  const toggle = (dish) => {
    if (selection.some((entry) => entry.id === dish._id)) remove(dish._id);
    else onChange([...selection, { id: dish._id, name: dish.name, price: dish.price, isOptional: addAs === 'optional', extraPrice: dish.price }]);
  };
  const move = (entry) => update(entry.id, { isOptional: !entry.isOptional });

  return (
    <div className="dish-picker">
      <div className="row row--between">
        <span className="field__label">Dishes in this package</span>
        <div className="row">
          <span className="muted">Add as</span>
          <Segmented label="Add dishes as" options={ADD_AS} value={addAs} onChange={setAddAs} />
        </div>
      </div>
      <DishSearch selectedIds={new Set(selection.map((entry) => entry.id))} onToggle={toggle} />

      <ChipSection title="Included in the price" count={included.length} emptyText="No dishes yet. Search above to add some.">
        {included.map((entry) => (
          <DishChip key={entry.id} entry={entry} onMove={move} onRemove={remove} />
        ))}
      </ChipSection>
      {optional.length > 0 && (
        <ChipSection title="Optional extras" count={optional.length}>
          {optional.map((entry) => (
            <DishChip key={entry.id} entry={entry} onMove={move} onRemove={remove}>
              <div className="dish-chip__price">
                <MoneyInput aria-label={`Extra price for ${entry.name}`} value={entry.extraPrice} onChange={(extraPrice) => update(entry.id, { extraPrice })} />
              </div>
            </DishChip>
          ))}
        </ChipSection>
      )}
    </div>
  );
}

function ChipSection({ title, count, emptyText, children }) {
  return (
    <section className="dish-picker__section" aria-label={title}>
      <div className="dish-picker__heading">
        {title} · {count}
      </div>
      {count ? <ul className="dish-picker__chips">{children}</ul> : <p className="muted">{emptyText}</p>}
    </section>
  );
}

function DishChip({ entry, onMove, onRemove, children }) {
  const moveLabel = entry.isOptional ? `Include ${entry.name} in the price` : `Make ${entry.name} an optional extra`;
  return (
    <li className={clsx('dish-chip', entry.isOptional && 'dish-chip--optional')}>
      <span className="dish-chip__name">{entry.name}</span>
      {children}
      <button type="button" className="dish-chip__button" aria-label={moveLabel} title={moveLabel} onClick={() => onMove(entry)}>
        <ArrowRightLeft size={13} aria-hidden />
      </button>
      <button type="button" className="dish-chip__button" aria-label={`Remove ${entry.name}`} title="Remove" onClick={() => onRemove(entry.id)}>
        <X size={14} aria-hidden />
      </button>
    </li>
  );
}

/** Search box with a dropdown that stays open, so several dishes can be picked in a row. */
function DishSearch({ selectedIds, onToggle }) {
  const money = useMoney();
  const dishes = useAllDishes();
  const listId = useId();
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const options = searchByCategory(dishes.data ?? [], text);
  const optionId = (index) => `${listId}-${index}`;
  const activeId = open && options[active] ? optionId(active) : undefined;

  const choose = (dish) => {
    onToggle(dish);
    if (text) {
      setText('');
      setActive(0);
    }
  };

  const onKeyDown = (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setOpen(true);
      if (open) setActive(Math.max(0, Math.min(options.length - 1, active + (event.key === 'ArrowDown' ? 1 : -1))));
    } else if (event.key === 'Enter') {
      event.preventDefault(); // never submit the package form from the search box
      if (open && options[active]) choose(options[active]);
    } else if (event.key === 'Escape' && open) {
      event.preventDefault(); // close the list, not the dialog
      setOpen(false);
    }
  };

  return (
    <div className="combobox">
      <div className="search-input" style={{ minWidth: 0 }}>
        <Search size={16} aria-hidden />
        <input
          className="input"
          role="combobox"
          aria-label="Search dishes to add"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={activeId}
          aria-autocomplete="list"
          autoComplete="off"
          value={text}
          placeholder="Search by dish or category…"
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onChange={(event) => {
            setText(event.target.value);
            setActive(0);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
        />
      </div>
      {open && (
        // Keeping focus in the input stops onBlur from closing the list while dishes are being picked.
        <ul className="combobox__list" id={listId} role="listbox" aria-label="Dishes" aria-multiselectable="true" onMouseDown={(event) => event.preventDefault()}>
          <ActiveOptionScroller id={activeId} />
          {dishes.isLoading && (
            <li className="combobox__empty">
              <Spinner size={16} /> Loading dishes…
            </li>
          )}
          {dishes.isError && !dishes.data && (
            <li className="combobox__empty">
              Couldn’t load dishes.{' '}
              <Button size="sm" onClick={() => dishes.refetch()}>
                Try again
              </Button>
            </li>
          )}
          {dishes.data && options.length === 0 && <li className="combobox__empty">No dishes match</li>}
          {options.map((dish, index) => {
            const selected = selectedIds.has(dish._id);
            const category = dish.category?.name ?? 'Other';
            const startsGroup = index === 0 || category !== (options[index - 1].category?.name ?? 'Other');
            return (
              <Fragment key={dish._id}>
                {startsGroup && (
                  <li className="dish-option__category" role="presentation">
                    {category}
                  </li>
                )}
                <li id={optionId(index)} role="option" aria-selected={selected} className={clsx('dish-option', index === active && 'dish-option--active')} onMouseMove={() => setActive(index)} onClick={() => choose(dish)}>
                  <span className="dish-option__check">{selected && <Check size={15} aria-hidden />}</span>
                  <span className="dish-option__name truncate">{dish.name}</span>
                  {!dish.isAvailable && <Badge>Unavailable</Badge>}
                  <span className="table-secondary nowrap">{money.format(dish.price)}</span>
                </li>
              </Fragment>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Keeps the keyboard-highlighted option in view. */
function ActiveOptionScroller({ id }) {
  useEffect(() => {
    if (id) document.getElementById(id)?.scrollIntoView({ block: 'nearest' });
  }, [id]);
  return null;
}
