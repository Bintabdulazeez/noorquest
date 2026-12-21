import {
  AudioLines, Award, BookOpen, Calendar, CalendarCheck, Compass, Feather, Flame, Gem, GraduationCap, Lamp, Map, Moon,
  Rocket, Scale, ScrollText, Sparkles, Star, Target, TreePalm, Trophy, Mountain, Heart, Sun, type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const ICONS: Record<string, LucideIcon> = {
  'audio-lines': AudioLines, award: Award, 'book-open': BookOpen, calendar: Calendar, 'calendar-check': CalendarCheck,
  compass: Compass, feather: Feather, flame: Flame, gem: Gem, 'graduation-cap': GraduationCap, lamp: Lamp, map: Map,
  moon: Moon, rocket: Rocket, scale: Scale, 'scroll-text': ScrollText, sparkles: Sparkles, star: Star, target: Target,
  palm: TreePalm, trophy: Trophy, mountain: Mountain, heart: Heart, sun: Sun,
};
export const ICON_NAMES = Object.keys(ICONS);

export function DynamicIcon({ name, className }: { name: string | null | undefined; className?: string }) {
  const Icon = ICONS[name ?? ''] ?? BookOpen;
  return <Icon className={className} aria-hidden />;
}

export const AVATARS = ['star', 'moon', 'lamp', 'book-open', 'compass', 'feather', 'gem', 'rocket', 'palm', 'mountain', 'heart', 'sparkles'] as const;
const AVATAR_BG = ['bg-purple-100 text-purple-700', 'bg-gold-100 text-gold-700', 'bg-rose-100 text-rose-600', 'bg-cream text-purple-800'];

export function Avatar({ name, size = 'md', className }: { name: string | null | undefined; size?: 'sm' | 'md' | 'lg' | 'xl'; className?: string }) {
  const idx = Math.max(0, AVATARS.indexOf((name ?? 'star') as (typeof AVATARS)[number]));
  const sizes = { sm: 'size-8 [&_svg]:size-4', md: 'size-11 [&_svg]:size-5', lg: 'size-16 [&_svg]:size-8', xl: 'size-24 [&_svg]:size-11' };
  return (
    <span className={cn('inline-grid shrink-0 place-items-center rounded-2xl ring-2 ring-white', AVATAR_BG[idx % AVATAR_BG.length], sizes[size], className)}>
      <DynamicIcon name={name ?? 'star'} />
    </span>
  );
}

export const ACCENTS: Record<string, { bg: string; text: string; ring: string; soft: string }> = {
  purple: { bg: 'bg-royal', text: 'text-white', ring: 'ring-purple-200', soft: 'bg-purple-50 text-purple-700' },
  gold: { bg: 'bg-gold', text: 'text-purple-900', ring: 'ring-gold-200', soft: 'bg-gold-50 text-gold-700' },
  pink: { bg: 'bg-pink', text: 'text-purple-900', ring: 'ring-rose-200', soft: 'bg-rose-50 text-rose-600' },
  plum: { bg: 'bg-purple-600', text: 'text-white', ring: 'ring-purple-200', soft: 'bg-purple-100 text-purple-800' },
};
export const accentOf = (a: string | null | undefined) => ACCENTS[a ?? 'purple'] ?? ACCENTS.purple;
