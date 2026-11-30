export type WorkType = 'finished' | 'wip' | 'exercise';

export const WORK_TYPES: WorkType[] = ['finished', 'wip', 'exercise'];

export function isWorkType(value: unknown): value is WorkType {
  return value === 'finished' || value === 'wip' || value === 'exercise';
}
