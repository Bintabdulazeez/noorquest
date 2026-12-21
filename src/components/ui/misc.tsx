import * as React from 'react';
import * as ProgressPrimitive from '@radix-ui/react-progress';
import * as SwitchPrimitive from '@radix-ui/react-switch';
import * as CheckboxPrimitive from '@radix-ui/react-checkbox';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Badge({ className, tone = 'purple', ...p }: React.HTMLAttributes<HTMLSpanElement> & { tone?: 'purple' | 'gold' | 'pink' | 'ink' | 'outline' }) {
  const tones = {
    purple: 'bg-purple-100 text-purple-800',
    gold: 'bg-gold-100 text-gold-700',
    pink: 'bg-rose-100 text-rose-700',
    ink: 'bg-ink-100 text-ink-700',
    outline: 'border border-purple-200 text-purple-700',
  };
  return <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold [&_svg]:size-3', tones[tone], className)} {...p} />;
}

export function Progress({ value, className, indicatorClassName, label }: { value: number; className?: string; indicatorClassName?: string; label?: string }) {
  return (
    <ProgressPrimitive.Root aria-label={label} value={value} className={cn('relative h-2.5 w-full overflow-hidden rounded-full bg-purple-100', className)}>
      <ProgressPrimitive.Indicator className={cn('h-full rounded-full bg-gradient-to-r from-purple-600 to-purple-400 transition-transform duration-500', indicatorClassName)} style={{ transform: `translateX(-${100 - Math.min(100, Math.max(0, value))}%)` }} />
    </ProgressPrimitive.Root>
  );
}

export const Switch = React.forwardRef<React.ElementRef<typeof SwitchPrimitive.Root>, React.ComponentPropsWithoutRef<typeof SwitchPrimitive.Root>>(({ className, ...p }, ref) => (
  <SwitchPrimitive.Root ref={ref} className={cn('peer inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent bg-ink-200 transition-colors data-[state=checked]:bg-royal disabled:opacity-50', className)} {...p}>
    <SwitchPrimitive.Thumb className="pointer-events-none block size-6 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-5 data-[state=unchecked]:translate-x-0" />
  </SwitchPrimitive.Root>
));
Switch.displayName = 'Switch';

export const Checkbox = React.forwardRef<React.ElementRef<typeof CheckboxPrimitive.Root>, React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>>(({ className, ...p }, ref) => (
  <CheckboxPrimitive.Root ref={ref} className={cn('peer size-5 shrink-0 rounded-md border-2 border-purple-300 bg-white data-[state=checked]:border-royal data-[state=checked]:bg-royal data-[state=checked]:text-white', className)} {...p}>
    <CheckboxPrimitive.Indicator className="flex items-center justify-center"><Check className="size-3.5" strokeWidth={3} /></CheckboxPrimitive.Indicator>
  </CheckboxPrimitive.Root>
));
Checkbox.displayName = 'Checkbox';

export const Tabs = TabsPrimitive.Root;
export const TabsList = ({ className, ...p }: React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>) => (
  <TabsPrimitive.List className={cn('inline-flex gap-1 rounded-xl bg-purple-50 p-1', className)} {...p} />
);
export const TabsTrigger = ({ className, ...p }: React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>) => (
  <TabsPrimitive.Trigger className={cn('rounded-lg px-4 py-2 text-sm font-semibold text-purple-700 transition-colors data-[state=active]:bg-white data-[state=active]:text-purple-900 data-[state=active]:shadow-soft', className)} {...p} />
);
export const TabsContent = TabsPrimitive.Content;

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('animate-pulse rounded-xl bg-purple-100/70', className)} />;
}

export function Spinner({ className, label = 'Loading' }: { className?: string; label?: string }) {
  return (
    <div role="status" className={cn('flex items-center justify-center p-10', className)}>
      <span className="size-8 animate-spin rounded-full border-4 border-purple-100 border-t-royal" />
      <span className="sr-only">{label}</span>
    </div>
  );
}
