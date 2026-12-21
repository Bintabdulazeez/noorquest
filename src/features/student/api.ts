import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn as never, args as never);
  if (error) throw error;
  return data as T;
}

export type QuizCard = { id: string; title: string; difficulty: string; estimated_minutes: number; category_name: string; category_slug: string; icon: string; accent?: string };
export type Dashboard = {
  profile: { display_name: string; nickname: string; avatar: string; age_group_id: number | null; status: string; account_type: string; age_group: { name: string; level_label: string } | null };
  total_points: number; level: number; quizzes_completed: number; attempts_total: number; average_score: number | null; streak: number; longest_streak: number;
  badges: { slug: string; name: string; icon: string; tier: string; awarded_at: string }[]; badges_available: number;
  weekly_goal: { target: number; bonus_points: number; completed: number };
  recent: { attempt_id: string; quiz_id: string; title: string; category_name: string; category_slug: string; icon: string; percentage: number; passed: boolean; points_earned: number; created_at: string }[];
  trend: { date: string; average: number; count: number }[];
  category_progress: { slug: string; name: string; icon: string; accent: string; total: number; completed: number; average: number | null }[];
  recommended: QuizCard[];
  unread_notifications: number;
};
export type DailyChallenge = { id: string; date: string; bonus_points: number; completed: boolean; attempt_id: string | null; quiz: QuizCard & { category_slug: string } } | null;
export type CategoryOverview = { id: string; slug: string; name: string; description: string; icon: string; accent: string; image_path: string | null; quiz_count: number; completed_count: number; difficulties: string[]; subcategories: { id: string; slug: string; name: string }[] };
export type CategoryQuizzes = {
  category: { id: string; slug: string; name: string; description: string; icon: string; accent: string; image_path: string | null } | null;
  subcategories: { id: string; slug: string; name: string; description: string }[];
  quizzes: { id: string; title: string; description: string; difficulty: string; mode: string; subcategory_id: string | null; estimated_minutes: number; time_limit_seconds: number | null; question_count: number; age_group_ids: number[]; best_percentage: number | null; attempts: number; passed: boolean }[];
};
export type QuizDetails = {
  quiz: { id: string; title: string; description: string; difficulty: string; mode: string; feedback_mode: string; time_limit_seconds: number | null; passing_score: number; allow_retry: boolean; max_attempts: number | null; scholarly_approach: string | null; estimated_minutes: number; status: string; show_explanations: boolean };
  category: { id: string; slug: string; name: string; icon: string; accent: string };
  age_groups: { id: number; name: string; level_label: string }[];
  question_count: number; attempts_used: number; best_percentage: number | null; last_attempt_id: string | null; open_attempt_id: string | null; can_start: boolean; blocked_reason: string | null;
} | null;

export type AttemptQuestion = {
  position: number; question_id: string; type: 'single_choice' | 'multiple_choice' | 'true_false' | 'fill_blank' | 'matching' | 'arabic_completion';
  prompt: string; prompt_arabic: string | null; image_path: string | null; audio_path: string | null;
  options: { id: string; text: string; is_arabic: boolean }[]; match_left: { id: string; text: string; is_arabic: boolean }[]; match_choices: string[];
};
export type Answer = { option_id?: string; option_ids?: string[]; text?: string; pairs?: Record<string, string> };
export type Feedback = { is_correct: boolean; correct: { option_ids?: string[]; accepted_answers?: string[]; pairs?: { id: string; text: string; match_text: string }[] }; explanation: string | null; reference: string | null };
export type Attempt = {
  id: string; status: 'in_progress' | 'submitted'; quiz_id: string;
  quiz?: { title: string; category_name: string; category_slug: string; difficulty: string; mode: string; feedback_mode: string; passing_score: number; time_limit_seconds: number | null; show_explanations: boolean; scholarly_approach: string | null };
  attempt_number?: number; started_at?: string; expires_at?: string | null; server_now?: string; is_daily_challenge?: boolean;
  questions?: AttemptQuestion[]; answers?: Record<string, { answer: Answer; locked: boolean; feedback: Feedback | null }>;
};
export type Rewards = { points_earned: number; breakdown: { label: string; points: number }[]; new_badges: { slug: string; name: string; icon: string; tier: string; description: string }[]; level_before: number; level_after: number; streak: number; weekly_goal_met: boolean; challenge_bonus: number };
export type Review = {
  attempt_id: string; quiz_id: string; attempt_number: number; started_at: string; submitted_at: string; is_daily_challenge: boolean;
  quiz: NonNullable<Attempt['quiz']> & { allow_retry: boolean };
  result: { total_questions: number; correct_count: number; incorrect_count: number; unanswered_count: number; percentage: number; passed: boolean; time_taken_seconds: number; points_earned: number; created_at: string };
  rewards: Rewards | Record<string, never>;
  questions: (Omit<AttemptQuestion, 'options' | 'match_left' | 'match_choices'> & {
    options: { id: string; text: string; is_arabic: boolean; is_correct: boolean; match_text: string | null }[];
    your_answer: Answer | null; status: 'correct' | 'incorrect' | 'unanswered'; correct: Feedback['correct']; explanation: string | null; reference: string | null;
  })[];
};

export const useDashboard = () => useQuery({ queryKey: ['dashboard'], queryFn: () => rpc<Dashboard>('get_student_dashboard') });
export const useDailyChallenge = () => useQuery({ queryKey: ['daily-challenge'], queryFn: () => rpc<DailyChallenge>('get_daily_challenge') });
export const useCategories = () => useQuery({ queryKey: ['categories-overview'], queryFn: () => rpc<CategoryOverview[]>('get_categories_overview') });
export const useCategory = (slug: string) => useQuery({ queryKey: ['category', slug], queryFn: () => rpc<CategoryQuizzes>('get_category_quizzes', { p_slug: slug }) });
export const useQuizDetails = (id: string) => useQuery({ queryKey: ['quiz', id], queryFn: () => rpc<QuizDetails>('get_quiz_details', { p_quiz_id: id }) });
export const useReview = (attemptId: string) => useQuery({ queryKey: ['review', attemptId], queryFn: () => rpc<Review>('get_attempt_review', { p_attempt_id: attemptId }) });
export const useAgeGroups = () => useQuery({
  queryKey: ['age-groups'], staleTime: 10 * 60_000,
  queryFn: async () => {
    const { data, error } = await supabase.from('age_groups').select('*').order('sort_order');
    if (error) throw error;
    return data;
  },
});
