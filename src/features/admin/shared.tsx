import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { Badge } from '@/components/ui/misc';

export function useAdminCategories() {
  return useQuery({
    queryKey: ['admin', 'categories'],
    queryFn: async () => {
      const { data, error } = await supabase.from('categories').select('*, subcategories(*)').order('sort_order');
      if (error) throw error;
      return data;
    },
  });
}

const STATUS_TONE: Record<string, 'ink' | 'gold' | 'purple' | 'pink' | 'outline'> = { draft: 'ink', under_review: 'pink', approved: 'gold', published: 'purple', archived: 'outline', active: 'purple', suspended: 'pink', paused: 'gold' };
export function StatusBadge({ s }: { s: string }) {
  return <Badge tone={STATUS_TONE[s] ?? 'ink'}>{s.replace('_', ' ')}</Badge>;
}

export function Th({ children, className = '' }: { children?: React.ReactNode; className?: string }) {
  return <th scope="col" className={`whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-500 ${className}`}>{children}</th>;
}
export function Td({ children, className = '' }: { children?: React.ReactNode; className?: string }) {
  return <td className={`px-4 py-3 align-middle text-sm ${className}`}>{children}</td>;
}

export function slugify(s: string) {
  return s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 60);
}

/** Upload a validated file to the content-media bucket and return its path. */
export async function uploadMedia(file: File, folder: 'categories' | 'questions' | 'quizzes') {
  const allowed = ['image/png', 'image/jpeg', 'image/webp', 'audio/mpeg', 'audio/mp4', 'audio/ogg', 'audio/wav'];
  if (!allowed.includes(file.type)) throw new Error('Only PNG, JPEG, WebP images or MP3/M4A/OGG/WAV audio are allowed.');
  if (file.size > 5 * 1024 * 1024) throw new Error('Files must be 5 MB or smaller.');
  const ext = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin';
  const path = `${folder}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from('content-media').upload(path, file, { contentType: file.type, upsert: false, cacheControl: '31536000' });
  if (error) throw error;
  return path;
}
