import type { ReactNode } from 'react';
import { Logo } from '@/components/brand/logo';
import { HeroIllustration } from '@/components/brand/illustrations';

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.1fr]">
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <Logo />
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          <h1 className="text-3xl font-bold">{title}</h1>
          {subtitle && <p className="mt-2 text-ink-500">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </main>
      </div>
      <aside className="relative hidden overflow-hidden bg-deep pattern-stars lg:flex lg:flex-col lg:items-center lg:justify-center lg:p-12">
        <HeroIllustration className="w-full max-w-md" />
        <blockquote className="mt-8 max-w-sm text-center text-cream">
          <p className="arabic text-2xl text-gold">وَقُل رَّبِّ زِدْنِي عِلْمًا</p>
          <p className="mt-2 text-sm text-purple-200">“And say: My Lord, increase me in knowledge.” — Qur'an 20:114</p>
        </blockquote>
      </aside>
    </div>
  );
}
