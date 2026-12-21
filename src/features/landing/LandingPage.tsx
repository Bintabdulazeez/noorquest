import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import * as Accordion from '@radix-ui/react-accordion';
import { ArrowRight, Award, BarChart3, CalendarCheck, ChevronDown, Flame, HeartHandshake, Lock, ShieldCheck, Sparkles, Trophy, Users, BookCheck, Layers } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/misc';
import { HeroIllustration, StarBadge } from '@/components/brand/illustrations';
import { DynamicIcon, accentOf } from '@/components/brand/icons';
import { useAuth, homePathFor } from '@/features/auth/AuthProvider';
import { cn } from '@/lib/utils';

type CategoryOverview = { id: string; slug: string; name: string; description: string; icon: string; accent: string; quiz_count: number; subcategories: { name: string }[] };

const fade = { initial: { opacity: 0, y: 16 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-60px' }, transition: { duration: 0.5 } };

export default function LandingPage() {
  const auth = useAuth();
  const cats = useQuery({
    queryKey: ['categories-overview', 'public'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_categories_overview');
      if (error) throw error;
      return data as unknown as CategoryOverview[];
    },
  });
  const ctaTo = auth.session ? homePathFor(auth) : '/register';

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-cream">
        <div className="absolute inset-0 pattern-stars-light" aria-hidden />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-5 py-14 md:grid-cols-[1.1fr_1fr] md:py-20">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
            <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-purple-700 shadow-soft"><Sparkles className="size-3.5 text-gold-500" /> Islamic learning for ages 4 and up</span>
            <h1 className="mt-5 text-4xl font-bold leading-[1.1] sm:text-5xl lg:text-6xl">Learn your deen through <span className="relative whitespace-nowrap text-royal">joyful quests<svg className="absolute -bottom-2 left-0 w-full" viewBox="0 0 200 12" aria-hidden><path d="M2 9c50-8 146-8 196 0" stroke="#F2B84B" strokeWidth="5" fill="none" strokeLinecap="round" /></svg></span></h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-600">Tajweed, Aqeedah, Fiqh, Hadith, Qur'an and Seerah — in short, engaging quizzes with gentle explanations, authentic references and rewards that celebrate real learning.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" variant="primary"><Link to={ctaTo}>{auth.session ? 'Go to my dashboard' : 'Start learning free'} <ArrowRight /></Link></Button>
              {!auth.session && <Button asChild size="lg" variant="outline"><Link to="/register?type=parent">I'm a parent</Link></Button>}
            </div>
            <dl className="mt-10 grid max-w-md grid-cols-3 gap-4">
              {[['6', 'subjects'], [cats.data ? String(cats.data.reduce((n, c) => n + c.quiz_count, 0)) : '—', 'quizzes'], ['5', 'age levels']].map(([v, l]) => (
                <div key={l}><dt className="sr-only">{l}</dt><dd className="font-display text-3xl font-bold text-purple-900">{v}</dd><dd className="text-sm text-ink-500">{l}</dd></div>
              ))}
            </dl>
          </motion.div>
          <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.7, delay: 0.1 }} className="relative">
            <HeroIllustration className="mx-auto w-full max-w-md drop-shadow-2xl" />
            <div className="absolute -left-2 top-1/3 hidden rounded-2xl bg-white p-3 shadow-lift sm:flex sm:items-center sm:gap-3">
              <span className="grid size-10 place-items-center rounded-xl bg-gold-100"><Flame className="size-5 text-gold-600" /></span>
              <div><p className="text-xs text-ink-500">Learning streak</p><p className="font-display font-bold text-purple-900">7 days</p></div>
            </div>
            <div className="absolute -right-2 bottom-10 hidden rounded-2xl bg-white p-3 shadow-lift sm:flex sm:items-center sm:gap-3">
              <StarBadge className="size-10" />
              <div><p className="text-xs text-ink-500">Badge earned</p><p className="font-display font-bold text-purple-900">Qur'an Star</p></div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Intro */}
      <section className="mx-auto max-w-4xl px-5 py-16 text-center">
        <motion.div {...fade}>
          <p className="arabic text-3xl text-purple-700">طَلَبُ الْعِلْمِ فَرِيضَةٌ عَلَى كُلِّ مُسْلِمٍ</p>
          <p className="mt-3 text-sm text-ink-500">“Seeking knowledge is an obligation upon every Muslim.” — Sunan Ibn Majah 224</p>
          <p className="mx-auto mt-8 max-w-2xl text-lg leading-relaxed text-ink-600">Noor Quest turns that journey into something children look forward to. Every question is written with care, explained simply, and linked to the Qur'an, authentic hadith or recognised scholarship, so learners understand the <em>why</em>, not just the answer.</p>
        </motion.div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="scroll-mt-20 bg-white py-16">
        <div className="mx-auto max-w-6xl px-5">
          <motion.h2 {...fade} className="text-center text-3xl font-bold sm:text-4xl">How it works</motion.h2>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              { icon: Layers, title: 'Choose a subject', body: 'Pick from six subjects and the level that suits you. Learners always progress at their own pace.' },
              { icon: BookCheck, title: 'Take a short quiz', body: 'One question at a time: multiple choice, matching, fill-in-the-blank and Arabic ayah completion.' },
              { icon: Award, title: 'Learn and grow', body: 'See gentle corrections with references, earn points and badges, and watch your progress grow.' },
            ].map((s, i) => (
              <motion.div key={s.title} {...fade} transition={{ duration: 0.5, delay: i * 0.1 }} className="relative rounded-3xl border border-purple-100 bg-mist p-7">
                <span className="absolute right-6 top-6 font-display text-5xl font-bold text-purple-100">{i + 1}</span>
                <span className="grid size-12 place-items-center rounded-2xl bg-royal text-gold"><s.icon className="size-6" /></span>
                <h3 className="mt-5 text-xl font-semibold">{s.title}</h3>
                <p className="mt-2 text-ink-600">{s.body}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Categories */}
      <section id="categories" className="scroll-mt-20 py-16">
        <div className="mx-auto max-w-6xl px-5">
          <motion.div {...fade} className="text-center">
            <h2 className="text-3xl font-bold sm:text-4xl">Six paths of Islamic learning</h2>
            <p className="mx-auto mt-3 max-w-2xl text-ink-500">From the letters of the Qur'an to the life of the Prophet ﷺ.</p>
          </motion.div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {cats.isPending && Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-56" />)}
            {cats.data?.map((c, i) => {
              const a = accentOf(c.accent);
              return (
                <motion.article key={c.id} {...fade} transition={{ duration: 0.45, delay: (i % 3) * 0.08 }} className="group rounded-3xl border border-purple-100 bg-white p-6 shadow-soft transition-shadow hover:shadow-lift">
                  <div className="flex items-start justify-between">
                    <span className={cn('grid size-14 place-items-center rounded-2xl', a.bg, a.text)}><DynamicIcon name={c.icon} className="size-7" /></span>
                    <span className="rounded-full bg-purple-50 px-3 py-1 text-xs font-bold text-purple-700">{c.quiz_count} quizzes</span>
                  </div>
                  <h3 className="mt-5 text-xl font-semibold">{c.name}</h3>
                  <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink-600">{c.description}</p>
                  <ul className="mt-4 flex flex-wrap gap-1.5">
                    {c.subcategories.slice(0, 3).map((s) => <li key={s.name} className="rounded-full bg-mist px-2.5 py-1 text-xs text-ink-600">{s.name}</li>)}
                    {c.subcategories.length > 3 && <li className="rounded-full bg-mist px-2.5 py-1 text-xs text-ink-500">+{c.subcategories.length - 3} more</li>}
                  </ul>
                </motion.article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Benefits + Gamification */}
      <section className="bg-deep pattern-stars py-20 text-white">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 lg:grid-cols-2">
          <motion.div {...fade}>
            <h2 className="text-3xl font-bold text-white sm:text-4xl">Rewards that celebrate <span className="text-gold">real learning</span></h2>
            <p className="mt-4 text-purple-200">Points come from understanding, not endless tapping. Retaking a quiz only earns points for improvement, and streaks reward gentle daily consistency rather than long screen time.</p>
            <div className="mt-8 grid grid-cols-2 gap-4">
              {[{ icon: Trophy, t: 'Points & levels', d: 'From Seedling to Noor Master' }, { icon: Award, t: 'Badges', d: 'Qur\'an Star, Seerah Champion…' }, { icon: Flame, t: 'Learning streaks', d: 'Small steps every day' }, { icon: CalendarCheck, t: 'Daily & weekly goals', d: 'A fresh challenge each day' }].map((x) => (
                <div key={x.t} className="rounded-2xl bg-white/8 p-4 ring-1 ring-white/10">
                  <x.icon className="size-6 text-gold" />
                  <p className="mt-3 font-semibold">{x.t}</p>
                  <p className="text-sm text-purple-200">{x.d}</p>
                </div>
              ))}
            </div>
          </motion.div>
          <motion.div {...fade} className="grid gap-4 self-center">
            {[
              { icon: BookCheck, t: 'Accurate, referenced content', d: 'Questions cite the Qur\'an (surah:ayah), hadith collections with numbers, and recognised scholarly works. Content passes a review workflow before publication.' },
              { icon: HeartHandshake, t: 'Supportive, never shaming', d: 'Every mistake comes with a kind explanation. Learners are encouraged to try again when they are ready.' },
              { icon: Sparkles, t: 'Age-appropriate', d: 'Five age groups and five difficulty levels, without limiting anyone: children can explore any level.' },
            ].map((x) => (
              <div key={x.t} className="flex gap-4 rounded-2xl bg-white p-5 text-ink-700">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-gold-100 text-gold-700"><x.icon className="size-5" /></span>
                <div><p className="font-semibold text-purple-900">{x.t}</p><p className="mt-1 text-sm">{x.d}</p></div>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Parents */}
      <section id="parents" className="scroll-mt-20 py-20">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 md:grid-cols-2">
          <motion.div {...fade} className="rounded-3xl bg-cream p-8">
            <div className="space-y-4">
              {[{ icon: BarChart3, t: 'See progress at a glance', d: 'Scores, streaks, and strongest and weakest subjects.' }, { icon: Users, t: 'Secure family linking', d: 'Your child creates a one-time code; only you can use it.' }, { icon: Lock, t: 'You stay in control', d: 'Pause learning, adjust the age level, manage leaderboards, or delete the account.' }].map((x) => (
                <div key={x.t} className="flex gap-4 rounded-2xl bg-white p-4 shadow-soft">
                  <x.icon className="size-6 shrink-0 text-purple-600" />
                  <div><p className="font-semibold text-purple-900">{x.t}</p><p className="text-sm text-ink-600">{x.d}</p></div>
                </div>
              ))}
            </div>
          </motion.div>
          <motion.div {...fade}>
            <p className="text-sm font-bold uppercase tracking-wider text-gold-600">For parents and guardians</p>
            <h2 className="mt-2 text-3xl font-bold sm:text-4xl">Privacy and safety built in from day one</h2>
            <p className="mt-4 text-ink-600">We collect only what is needed: a first name or nickname, an email and an age group. Real names and emails are never shown publicly. Leaderboards use fun generated nicknames, and they are off by default for children under 13 until a parent enables them.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild size="lg"><Link to="/register?type=parent">Create a parent account</Link></Button>
              <Button asChild size="lg" variant="ghost"><Link to="/privacy"><ShieldCheck /> Our privacy promise</Link></Button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-20 bg-white py-20">
        <div className="mx-auto max-w-3xl px-5">
          <h2 className="text-center text-3xl font-bold sm:text-4xl">Frequently asked questions</h2>
          <Accordion.Root type="single" collapsible className="mt-10 space-y-3">
            {FAQ.map((f, i) => (
              <Accordion.Item key={i} value={String(i)} className="rounded-2xl border border-purple-100 bg-mist">
                <Accordion.Header>
                  <Accordion.Trigger className="group flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-semibold text-purple-900">
                    {f.q}<ChevronDown className="size-5 shrink-0 transition-transform group-data-[state=open]:rotate-180" />
                  </Accordion.Trigger>
                </Accordion.Header>
                <Accordion.Content className="px-5 pb-5 text-ink-600">{f.a}</Accordion.Content>
              </Accordion.Item>
            ))}
          </Accordion.Root>
        </div>
      </section>

      {/* CTA */}
      <section className="px-5 py-16">
        <div className="relative mx-auto max-w-5xl overflow-hidden rounded-[2rem] bg-royal px-8 py-14 text-center">
          <div className="absolute inset-0 pattern-stars" aria-hidden />
          <div className="relative">
            <h2 className="text-3xl font-bold text-white sm:text-4xl">Begin your quest today, bi-idhnillah</h2>
            <p className="mx-auto mt-3 max-w-xl text-purple-200">Free to join. Learn a little every day and watch your light grow.</p>
            <Button asChild size="lg" variant="gold" className="mt-8"><Link to={ctaTo}>{auth.session ? 'Continue learning' : 'Create a free account'} <ArrowRight /></Link></Button>
          </div>
        </div>
      </section>
    </>
  );
}

const FAQ = [
  { q: 'Who is Noor Quest for?', a: 'Children and young people from about age 4 upwards, as well as families and teachers who want a fun way to revise Islamic knowledge. Content is grouped into five age groups and five difficulty levels.' },
  { q: 'How do you make sure the content is accurate?', a: 'Every question includes an explanation and a reference: Qur\'an surah and ayah, hadith collection and number, or a recognised scholarly work. Questions move through a draft → review → approved → published workflow, and only approved questions appear in quizzes. Where scholars legitimately differ, especially in Fiqh, we say so and name the approach used.' },
  { q: 'Which madhhab do the Fiqh quizzes follow?', a: 'Our default Fiqh quizzes focus on matters agreed upon by the four Sunni schools, and note differences where they exist. Administrators can label each quiz with its intended curriculum or scholarly approach.' },
  { q: 'Is my child\'s information safe?', a: 'We collect the minimum (first name or nickname, email and age group). Children\'s names and emails are never shown publicly. Leaderboards show auto-generated nicknames only, and are off by default for under-13s. Parents can delete a linked child\'s account and data at any time.' },
  { q: 'How do parent accounts work?', a: 'Create a parent account, then ask your child to open Settings → Family and generate a link code. Enter the code in your dashboard to see their progress and manage their settings. Codes expire after 24 hours and can only be used once.' },
  { q: 'Does it work on phones and offline?', a: 'Yes. Noor Quest works on phones, tablets and computers, and you can install it like an app. Pages you have visited stay available offline, and quiz answers saved while offline sync when you reconnect. Quizzes must be submitted online, so scores are always calculated securely.' },
];
