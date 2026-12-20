import { dayNumber, selectedPromptDay } from '@/lib/daily-prompt';
import { PromptStudio } from './prompt-studio';

export default async function TodayPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string | string[] }>;
}) {
  const { date } = await searchParams;
  const today = dayNumber(new Date());
  const day = selectedPromptDay(date, today);
  return <PromptStudio key={day} today={today} day={day} />;
}
