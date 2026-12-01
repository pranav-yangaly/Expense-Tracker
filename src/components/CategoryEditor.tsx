import { useEffect, useState } from 'react';
import { Check, Trash2 } from 'lucide-react';
import { Sheet } from './Sheet';
import { CategoryBadge, CategoryIcon, ICON_NAMES } from './CategoryIcon';
import { Field } from './ui';
import { CATEGORY_COLORS } from '../lib/defaults';
import type { Category } from '../lib/types';
import { useData } from '../hooks/useData';

interface Props {
  open: boolean;
  onClose: () => void;
  category?: Category | null;
  onSaved?: (id: string) => void;
}

export function CategoryEditor({ open, onClose, category, onSaved }: Props) {
  const { saveCategory, deleteCategory, expenses } = useData();
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('Sparkles');
  const [color, setColor] = useState(CATEGORY_COLORS[7]);
  const [keywords, setKeywords] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(category?.name ?? '');
    setIcon(category?.icon ?? 'Sparkles');
    setColor(category?.color ?? CATEGORY_COLORS[Math.floor(Math.random() * CATEGORY_COLORS.length)]);
    setKeywords((category?.keywords ?? []).join(', '));
    setConfirmDelete(false);
  }, [open, category]);

  const save = () => {
    if (!name.trim()) return;
    const id = saveCategory({
      id: category?.id,
      name: name.trim(),
      icon,
      color,
      isDefault: category?.isDefault ?? false,
      keywords: keywords
        .split(',')
        .map((k) => k.trim().toLowerCase())
        .filter(Boolean),
    });
    onSaved?.(id);
    onClose();
  };

  const usage = category ? expenses.filter((e) => e.categoryId === category.id).length : 0;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={category ? 'Edit category' : 'New category'}
      footer={
        <div className="flex gap-2">
          {category && category.id !== 'other' && (
            <button
              className={`btn ${confirmDelete ? 'bg-rose-500 text-white' : 'btn-ghost text-rose-500'}`}
              onClick={() => {
                if (!confirmDelete) return setConfirmDelete(true);
                deleteCategory(category.id);
                onClose();
              }}
            >
              <Trash2 className="h-4 w-4" />
              {confirmDelete ? 'Confirm' : ''}
            </button>
          )}
          <button className="btn btn-primary flex-1" disabled={!name.trim()} onClick={save}>
            <Check className="h-4 w-4" /> Save category
          </button>
        </div>
      }
    >
      <div className="space-y-5 pt-2">
        <div className="flex items-center gap-3">
          <CategoryBadge icon={icon} color={color} size="lg" />
          <input
            autoFocus={!category}
            className="input text-lg font-semibold"
            placeholder="Category name"
            value={name}
            maxLength={32}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && save()}
          />
        </div>

        <Field label="Color">
          <div className="flex flex-wrap gap-2.5">
            {CATEGORY_COLORS.map((c) => (
              <button
                key={c}
                aria-label={`Color ${c}`}
                onClick={() => setColor(c)}
                className="grid h-9 w-9 place-items-center rounded-full transition active:scale-90"
                style={{ backgroundColor: c, boxShadow: color === c ? `0 0 0 3px var(--tw-ring-offset-color, white), 0 0 0 5px ${c}` : undefined }}
              >
                {color === c && <Check className="h-4 w-4 text-white" />}
              </button>
            ))}
          </div>
        </Field>

        <Field label="Icon">
          <div className="grid grid-cols-8 gap-1.5">
            {ICON_NAMES.map((n) => (
              <button
                key={n}
                aria-label={n}
                onClick={() => setIcon(n)}
                className={`grid aspect-square place-items-center rounded-xl transition active:scale-90 ${
                  icon === n ? 'text-white' : 'bg-slate-100 text-slate-600 dark:bg-ink-700 dark:text-slate-300'
                }`}
                style={icon === n ? { backgroundColor: color } : undefined}
              >
                <CategoryIcon name={n} className="h-[18px] w-[18px]" />
              </button>
            ))}
          </div>
        </Field>

        <Field label="Auto-match keywords" hint="Comma separated. Used to auto-categorize bank imports, e.g. swiggy, zomato">
          <textarea className="input min-h-[72px] resize-none" value={keywords} onChange={(e) => setKeywords(e.target.value)} placeholder="merchant, store, app…" />
        </Field>

        {confirmDelete && (
          <p className="rounded-2xl bg-rose-500/10 p-3 text-sm text-rose-600 dark:text-rose-400">
            {usage > 0 ? `${usage} expense${usage > 1 ? 's' : ''} will be moved to “Other”. ` : ''}Tap Confirm to delete.
          </p>
        )}
      </div>
    </Sheet>
  );
}
