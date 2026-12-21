import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Archive, ArchiveRestore, ImagePlus, Pencil, Plus } from 'lucide-react';
import { supabase, mediaUrl } from '@/lib/supabase';
import { friendlyError } from '@/lib/errors';
import { PageHeader } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { Badge, Skeleton } from '@/components/ui/misc';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { ErrorState } from '@/components/ui/states';
import { DynamicIcon, ICON_NAMES, accentOf } from '@/components/brand/icons';
import { cn } from '@/lib/utils';
import { slugify, uploadMedia, useAdminCategories } from './shared';

type Cat = NonNullable<ReturnType<typeof useAdminCategories>['data']>[number];
type Sub = Cat['subcategories'][number];
type CatForm = { id?: string; name: string; slug: string; description: string; icon: string; accent: string; image_path: string | null; sort_order: number };
type SubForm = { id?: string; category_id: string; name: string; slug: string; description: string; sort_order: number };

export default function CategoriesPage() {
  const q = useAdminCategories();
  const qc = useQueryClient();
  const [cat, setCat] = useState<CatForm | null>(null);
  const [sub, setSub] = useState<SubForm | null>(null);
  const refresh = () => { qc.invalidateQueries({ queryKey: ['admin', 'categories'] }); qc.invalidateQueries({ queryKey: ['categories-overview'] }); };

  const archive = useMutation({
    mutationFn: async ({ table, id, value }: { table: 'categories' | 'subcategories'; id: string; value: boolean }) => {
      const { error } = await supabase.from(table).update({ is_archived: value }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success('Saved'); refresh(); },
    onError: (e) => toast.error(friendlyError(e)),
  });

  return (
    <>
      <PageHeader eyebrow="Content" title="Categories" subtitle="Organise learning areas and their topics."
        action={<Button onClick={() => setCat({ name: '', slug: '', description: '', icon: 'book-open', accent: 'purple', image_path: null, sort_order: (q.data?.length ?? 0) + 1 })}><Plus /> New category</Button>} />
      {q.isPending && <Skeleton className="h-96" />}
      {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      <div className="grid gap-4 lg:grid-cols-2">
        {q.data?.map((c) => {
          const acc = accentOf(c.accent);
          return (
            <Card key={c.id} className={cn('p-5', c.is_archived && 'opacity-60')}>
              <div className="flex items-start gap-4">
                {c.image_path ? <img src={mediaUrl(c.image_path)!} alt="" className="size-14 rounded-2xl object-cover" /> :
                  <span className={cn('grid size-14 place-items-center rounded-2xl', acc.soft, acc.text)}><DynamicIcon name={c.icon} className="size-7" /></span>}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2"><h2 className="font-display text-lg font-bold text-purple-900">{c.name}</h2>{c.is_archived && <Badge tone="outline">archived</Badge>}</div>
                  <p className="text-xs text-ink-400">/{c.slug}</p>
                  <p className="mt-1 line-clamp-2 text-sm text-ink-500">{c.description}</p>
                </div>
                <div className="flex gap-1">
                  <Button size="icon" variant="ghost" aria-label={`Edit ${c.name}`} onClick={() => setCat({ id: c.id, name: c.name, slug: c.slug, description: c.description, icon: c.icon, accent: c.accent, image_path: c.image_path, sort_order: c.sort_order })}><Pencil /></Button>
                  <Button size="icon" variant="ghost" aria-label={c.is_archived ? `Restore ${c.name}` : `Archive ${c.name}`} onClick={() => archive.mutate({ table: 'categories', id: c.id, value: !c.is_archived })}>{c.is_archived ? <ArchiveRestore /> : <Archive />}</Button>
                </div>
              </div>
              <div className="mt-4 border-t border-purple-50 pt-3">
                <div className="mb-2 flex items-center justify-between"><p className="text-xs font-semibold uppercase tracking-wide text-ink-400">Topics</p>
                  <Button size="sm" variant="ghost" onClick={() => setSub({ category_id: c.id, name: '', slug: '', description: '', sort_order: c.subcategories.length + 1 })}><Plus /> Add topic</Button></div>
                <ul className="flex flex-wrap gap-2">
                  {[...c.subcategories].sort((a: Sub, b: Sub) => a.sort_order - b.sort_order).map((s: Sub) => (
                    <li key={s.id} className={cn('group flex items-center gap-1 rounded-full border border-purple-100 bg-mist py-1 pl-3 pr-1 text-sm', s.is_archived && 'opacity-50 line-through')}>
                      {s.name}
                      <button className="rounded-full p-1 text-ink-400 hover:bg-white hover:text-purple-700" aria-label={`Edit ${s.name}`} onClick={() => setSub({ id: s.id, category_id: c.id, name: s.name, slug: s.slug, description: s.description, sort_order: s.sort_order })}><Pencil className="size-3.5" /></button>
                      <button className="rounded-full p-1 text-ink-400 hover:bg-white hover:text-purple-700" aria-label={s.is_archived ? `Restore ${s.name}` : `Archive ${s.name}`} onClick={() => archive.mutate({ table: 'subcategories', id: s.id, value: !s.is_archived })}>{s.is_archived ? <ArchiveRestore className="size-3.5" /> : <Archive className="size-3.5" />}</button>
                    </li>
                  ))}
                </ul>
              </div>
            </Card>
          );
        })}
      </div>
      {cat && <CategoryDialog value={cat} onClose={() => setCat(null)} onSaved={() => { setCat(null); refresh(); }} />}
      {sub && <SubDialog value={sub} onClose={() => setSub(null)} onSaved={() => { setSub(null); refresh(); }} />}
    </>
  );
}

function CategoryDialog({ value, onClose, onSaved }: { value: CatForm; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState(value);
  const [uploading, setUploading] = useState(false);
  const save = useMutation({
    mutationFn: async () => {
      const row = { name: f.name.trim(), slug: f.slug || slugify(f.name), description: f.description.trim(), icon: f.icon, accent: f.accent, image_path: f.image_path, sort_order: f.sort_order };
      const { error } = f.id ? await supabase.from('categories').update(row).eq('id', f.id) : await supabase.from('categories').insert(row);
      if (error) throw error;
    },
    onSuccess: () => { toast.success('Category saved'); onSaved(); },
    onError: (e) => toast.error(friendlyError(e)),
  });
  async function onFile(file?: File) {
    if (!file) return;
    setUploading(true);
    try { setF({ ...f, image_path: await uploadMedia(file, 'categories') }); } catch (e) { toast.error(friendlyError(e)); } finally { setUploading(false); }
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={f.id ? 'Edit category' : 'New category'} wide>
        <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
          <Field label="Name" htmlFor="cat-name"><Input id="cat-name" required minLength={2} maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value, slug: f.id ? f.slug : slugify(e.target.value) })} /></Field>
          <Field label="URL slug" htmlFor="cat-slug" hint="Lowercase letters, numbers and dashes"><Input id="cat-slug" required pattern="[a-z0-9-]{2,60}" value={f.slug} onChange={(e) => setF({ ...f, slug: e.target.value })} /></Field>
          <Field label="Description" htmlFor="cat-desc" className="sm:col-span-2"><Textarea id="cat-desc" maxLength={1000} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
          <Field label="Accent colour" htmlFor="cat-accent"><Select id="cat-accent" value={f.accent} onChange={(e) => setF({ ...f, accent: e.target.value })}>{['purple', 'gold', 'pink', 'plum'].map((a) => <option key={a} value={a}>{a}</option>)}</Select></Field>
          <Field label="Display order" htmlFor="cat-order"><Input id="cat-order" type="number" min={0} value={f.sort_order} onChange={(e) => setF({ ...f, sort_order: Number(e.target.value) })} /></Field>
          <fieldset className="sm:col-span-2">
            <legend className="mb-2 text-sm font-semibold text-purple-900">Icon</legend>
            <div className="flex flex-wrap gap-2">
              {ICON_NAMES.map((n) => (
                <button type="button" key={n} aria-label={n} aria-pressed={f.icon === n} onClick={() => setF({ ...f, icon: n })}
                  className={cn('grid size-10 place-items-center rounded-xl border', f.icon === n ? 'border-royal bg-purple-50 text-royal' : 'border-purple-100 text-ink-500 hover:bg-mist')}><DynamicIcon name={n} className="size-5" /></button>
              ))}
            </div>
          </fieldset>
          <div className="sm:col-span-2">
            <p className="mb-2 text-sm font-semibold text-purple-900">Cover image (optional)</p>
            <div className="flex items-center gap-3">
              {f.image_path && <img src={mediaUrl(f.image_path)!} alt="" className="size-16 rounded-xl object-cover" />}
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-purple-200 px-4 py-2 text-sm font-semibold text-purple-800 hover:bg-mist">
                <ImagePlus className="size-4" /> {uploading ? 'Uploading…' : 'Upload PNG, JPEG or WebP'}
                <input type="file" className="sr-only" accept="image/png,image/jpeg,image/webp" onChange={(e) => onFile(e.target.files?.[0])} />
              </label>
              {f.image_path && <Button type="button" variant="ghost" size="sm" onClick={() => setF({ ...f, image_path: null })}>Remove</Button>}
            </div>
          </div>
          <div className="flex justify-end gap-3 sm:col-span-2"><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending} disabled={uploading}>Save category</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function SubDialog({ value, onClose, onSaved }: { value: SubForm; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState(value);
  const save = useMutation({
    mutationFn: async () => {
      const row = { category_id: f.category_id, name: f.name.trim(), slug: f.slug || slugify(f.name), description: f.description.trim(), sort_order: f.sort_order };
      const { error } = f.id ? await supabase.from('subcategories').update(row).eq('id', f.id) : await supabase.from('subcategories').insert(row);
      if (error) throw error;
    },
    onSuccess: () => { toast.success('Topic saved'); onSaved(); },
    onError: (e) => toast.error(friendlyError(e)),
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={f.id ? 'Edit topic' : 'New topic'}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
          <Field label="Name" htmlFor="sub-name"><Input id="sub-name" required minLength={2} maxLength={120} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value, slug: f.id ? f.slug : slugify(e.target.value) })} /></Field>
          <Field label="URL slug" htmlFor="sub-slug"><Input id="sub-slug" required pattern="[a-z0-9-]{2,60}" value={f.slug} onChange={(e) => setF({ ...f, slug: e.target.value })} /></Field>
          <Field label="Description" htmlFor="sub-desc"><Textarea id="sub-desc" maxLength={1000} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
          <div className="flex justify-end gap-3"><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Save topic</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
