import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AnswerInput } from './AnswerInputs';
import { toLearnerView } from '@/features/admin/QuestionPreview';
import type { AttemptQuestion } from '@/features/student/api';

const q = (over: Partial<AttemptQuestion>): AttemptQuestion => ({
  position: 1, question_id: 'q', type: 'single_choice', prompt: 'P', prompt_arabic: null, image_path: null, audio_path: null,
  options: [{ id: 'a', text: 'Makkah', is_arabic: false }, { id: 'b', text: 'Madinah', is_arabic: false }], match_left: [], match_choices: [], ...over,
});

describe('AnswerInput', () => {
  it('single choice is an accessible radio group', async () => {
    const onChange = vi.fn();
    render(<AnswerInput q={q({})} value={null} onChange={onChange} />);
    expect(screen.getByRole('radiogroup')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: /Madinah/ }));
    expect(onChange).toHaveBeenCalledWith({ option_id: 'b' });
  });

  it('multiple choice toggles selections', async () => {
    const onChange = vi.fn();
    render(<AnswerInput q={q({ type: 'multiple_choice' })} value={{ option_ids: ['a'] }} onChange={onChange} />);
    await userEvent.click(screen.getByRole('checkbox', { name: /Madinah/ }));
    expect(onChange).toHaveBeenCalledWith({ option_ids: ['a', 'b'] });
  });

  it('renders Arabic-only options right-to-left', () => {
    render(<AnswerInput q={q({ options: [{ id: 'a', text: 'الْعَالَمِينَ', is_arabic: true }, { id: 'b', text: 'ل and ر', is_arabic: true }] })} value={null} onChange={() => {}} />);
    expect(screen.getByText('الْعَالَمِينَ')).toHaveAttribute('lang', 'ar');
    expect(screen.getByText('ل and ر')).toHaveAttribute('dir', 'ltr');
  });

  it('does not reveal the answer key without feedback, and shows it with feedback', () => {
    const preview = toLearnerView({ type: 'single_choice', prompt: 'P', options: [{ text: 'Makkah', is_correct: true, is_arabic: false }, { text: 'Madinah', is_correct: false, is_arabic: false }] });
    const { rerender, container } = render(<AnswerInput q={preview.view} value={null} onChange={() => {}} />);
    expect(container.innerHTML).not.toMatch(/gold-400/);
    rerender(<AnswerInput q={preview.view} value={null} onChange={() => {}} feedback={preview.feedback} disabled />);
    expect(container.innerHTML).toMatch(/gold-400/);
  });

  it('the learner view never carries is_correct', () => {
    const { view } = toLearnerView({ type: 'multiple_choice', prompt: 'P', options: [{ text: 'A', is_correct: true, is_arabic: false }, { text: 'B', is_correct: false, is_arabic: false }, { text: 'C', is_correct: true, is_arabic: false }] });
    expect(JSON.stringify(view)).not.toMatch(/is_correct/);
  });
});
