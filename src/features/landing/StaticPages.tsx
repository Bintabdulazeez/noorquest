import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Mail } from 'lucide-react';
import { Link } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/ui/button';

function Doc({ title, updated, children }: { title: string; updated?: string; children: ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl px-5 py-14">
      <h1 className="text-4xl font-bold">{title}</h1>
      {updated && <p className="mt-2 text-sm text-ink-500">Last updated {updated}</p>}
      <div className="mt-8 space-y-5 leading-relaxed text-ink-700 [&_h2]:mt-10 [&_h2]:text-2xl [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc">{children}</div>
    </article>
  );
}

export function PrivacyPage() {
  return (
    <Doc title="Privacy Policy" updated="December 2026">
      <p>Noor Quest is designed for children, so we follow the principle of <strong>data minimisation</strong>: we only collect what we need to run the service.</p>
      <h2>What we collect</h2>
      <ul><li>Account details: a first name or nickname, an email address, a password (stored securely as a hash by our authentication provider) and an age group.</li><li>Learning activity: quiz attempts, answers, scores, points, badges and streaks.</li><li>For parents: your name and email, and links to the child accounts you verify.</li></ul>
      <h2>What we never do</h2>
      <ul><li>We never show children's names or emails publicly. Leaderboards use generated nicknames.</li><li>We do not sell data or show third-party advertising.</li><li>We do not allow photo uploads by learners; avatars are chosen from built-in icons.</li></ul>
      <h2>Children under 13</h2>
      <p>Accounts for learners under 13 must be created by, or with the permission of, a parent or guardian. Parents can link their own account to view progress, change settings, pause learning, and permanently delete their child's account and data. Leaderboards are off by default for this age group.</p>
      <h2>Your rights</h2>
      <p>You can view and update your details in Settings, and permanently delete your account at any time from Settings → Account. Deletion removes your profile and all learning records. For any other request, <Link to="/contact" className="font-semibold text-purple-700 underline">contact us</Link>.</p>
      <h2>Security</h2>
      <p>Access to data is enforced in the database with row-level security, so a learner can only see their own records and a parent can only see children they have verified. Administrative actions are audit-logged.</p>
      <p className="rounded-2xl bg-cream p-4 text-sm">Operators deploying Noor Quest should review this policy with legal counsel to meet local requirements (for example COPPA, GDPR / UK GDPR and the Age Appropriate Design Code).</p>
    </Doc>
  );
}

export function TermsPage() {
  return (
    <Doc title="Terms of Use" updated="December 2026">
      <p>By using Noor Quest you agree to use it respectfully and for learning. Parents and guardians are responsible for supervising children's use.</p>
      <h2>Educational content</h2>
      <p>We work hard to ensure all content is accurate and referenced, and questions are reviewed before publication. Noor Quest is a learning aid and does not replace learning from qualified teachers and scholars. Where scholars hold different valid opinions, we aim to say so. If you spot a mistake, please tell us and we will review it promptly.</p>
      <h2>Accounts</h2>
      <ul><li>Keep your password private.</li><li>Do not try to access other people's accounts or manipulate scores.</li><li>We may suspend accounts that misuse the service.</li></ul>
      <h2>Healthy use</h2>
      <p>Noor Quest is designed for short, focused sessions. We encourage balanced screen time, and rewards are built to celebrate consistency rather than long sessions.</p>
    </Doc>
  );
}

export function ContactPage() {
  const branding = useQuery({
    queryKey: ['setting', 'branding'],
    queryFn: async () => (await supabase.from('platform_settings').select('value').eq('key', 'branding').single()).data?.value as { support_email?: string } | undefined,
  });
  const email = branding.data?.support_email ?? 'support@example.org';
  return (
    <Doc title="Contact us">
      <p>Questions, feedback, or noticed a mistake in a question? We would love to hear from you, and every content report is reviewed by our team.</p>
      <div className="rounded-3xl bg-cream p-6">
        <Mail className="size-8 text-purple-600" />
        <p className="mt-3 font-semibold text-purple-900">Email our team</p>
        <p className="text-ink-600">{email}</p>
        <Button asChild className="mt-4"><a href={`mailto:${email}`}>Send an email</a></Button>
      </div>
      <p className="text-sm text-ink-500">For privacy or data deletion requests, you can also delete your account directly from Settings → Account.</p>
    </Doc>
  );
}
