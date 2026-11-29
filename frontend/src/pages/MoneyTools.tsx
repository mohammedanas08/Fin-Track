import { useState, useEffect, FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ChevronRight, Plus } from 'lucide-react';
import { api } from '../services/api';
import { CategoryTile, colorFor, iconKeyFor, ICONS, IconTile, Sheet, Status, TILE_COLORS } from '../components/ui';

type Category = { id: string; name: string; kind: string; icon: string; color: string; parent_id: string | null };

/** Categories screen: list per type, create/edit in a sheet with a drawn icon set and colour swatches. */
export function MoneyTools() {
  const navigate = useNavigate();
  const [categories, setCategories] = useState<Category[]>([]);
  const [editing, setEditing] = useState<Category | 'new'>();
  const [kind, setKind] = useState('expense');
  const [icon, setIcon] = useState('tag');
  const [color, setColor] = useState(TILE_COLORS[0]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [refresh, reload] = useState(0);

  useEffect(() => {
    let active = true;
    api.request<Category[]>('/api/v1/categories').then(list => { if (active) setCategories(list); }).catch(e => active && setMessage(String(e)));
    return () => { active = false; };
  }, [refresh]);

  function openEditor(c: Category | 'new') {
    setEditing(c);
    setIcon(c === 'new' ? 'tag' : iconKeyFor(c.name, c.icon));
    setColor(c === 'new' ? TILE_COLORS[0] : colorFor(c.name, c.color));
  }

  async function write(path: string, method: string, data: object) {
    setBusy(true); setMessage('');
    try { await api.request('/api/v1/' + path, { method, body: JSON.stringify(data) }); setEditing(undefined); reload(n => n + 1); setMessage('Saved'); }
    catch (e) { setMessage(String(e)); } finally { setBusy(false); }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const body = { ...fields, kind, icon, color, parent_id: fields.parent_id || null };
    void write(editing && editing !== 'new' ? 'categories/' + editing.id : 'categories', editing && editing !== 'new' ? 'PUT' : 'POST', body);
  }

  const current = editing && editing !== 'new' ? editing : undefined;
  const list = categories.filter(c => c.kind === kind);
  const parentName = (id: string | null) => categories.find(p => p.id === id)?.name;

  return (
    <div className="screen">
      <header className="screen-head">
        <button className="icon-btn lg:hidden" aria-label="Back" onClick={() => navigate(-1)}><ArrowLeft className="w-5 h-5" /></button>
        <h1 className="screen-title flex-1">Categories</h1>
        <button className="btn-soft btn-sm" onClick={() => openEditor('new')}><Plus className="w-4 h-4" />New</button>
      </header>
      <div className="seg" role="group" aria-label="Category type">
        <button aria-pressed={kind === 'expense'} onClick={() => setKind('expense')}>Expense</button>
        <button aria-pressed={kind === 'income'} onClick={() => setKind('income')}>Income</button>
      </div>
      <Status message={message} />
      <div className="card py-1 mt-5">
        {list.map(c => (
          <button key={c.id} className="row w-full text-left" onClick={() => openEditor(c)}>
            <CategoryTile name={c.name} icon={c.icon} color={c.color} />
            <div className="min-w-0 flex-1">
              <p className="row-title">{c.name}</p>
              {c.parent_id && <p className="row-sub">Inside {parentName(c.parent_id)}</p>}
            </div>
            <ChevronRight className="w-5 h-5 muted" />
          </button>
        ))}
      </div>

      <Sheet open={!!editing} onClose={() => setEditing(undefined)} title={current ? 'Edit category' : `New ${kind} category`}>
        <form key={current?.id || 'new'} className="form-grid" onSubmit={submit}>
          <div className="flex items-center gap-3">
            <IconTile icon={icon} color={color} size={56} />
            <label className="field flex-1"><span>Name</span><input className="input" required minLength={2} maxLength={100} name="name" defaultValue={current?.name} /></label>
          </div>
          <div className="field"><span className="field-label">Icon</span>
            <div className="grid grid-cols-6 gap-2">
              {Object.keys(ICONS).map(k => {
                const Icon = ICONS[k];
                return (
                  <button type="button" key={k} aria-label={k} aria-pressed={icon === k} onClick={() => setIcon(k)}
                    className="h-11 rounded-xl flex items-center justify-center transition"
                    style={icon === k ? { background: color, color: '#fff' } : { background: 'var(--field)', color: 'var(--ink-2)' }}>
                    <Icon className="w-5 h-5" />
                  </button>
                );
              })}
            </div>
          </div>
          <div className="field"><span className="field-label">Colour</span>
            <div className="flex flex-wrap gap-2.5">
              {TILE_COLORS.map(c => (
                <button type="button" key={c} aria-label={`Colour ${c}`} aria-pressed={color === c} onClick={() => setColor(c)}
                  className="w-9 h-9 rounded-full transition" style={{ background: c, boxShadow: color === c ? `0 0 0 3px var(--surface), 0 0 0 5px ${c}` : 'none' }} />
              ))}
            </div>
          </div>
          <label className="field"><span>Inside another category (optional)</span>
            <select className="input" name="parent_id" defaultValue={current?.parent_id || ''}>
              <option value="">None</option>
              {list.filter(c => c.id !== current?.id).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <button className="btn-primary" disabled={busy}>{current ? 'Save changes' : 'Create category'}</button>
          {current && <button type="button" className="btn-danger" disabled={busy} onClick={() => { if (confirm('Archive ' + current.name + '? Past entries keep it.')) void write('categories/' + current.id + '/archive', 'POST', {}); }}>Archive category</button>}
        </form>
      </Sheet>
    </div>
  );
}
