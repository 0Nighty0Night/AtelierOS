import { todayYmd } from './streak';

export type MentorStatus = 'online' | 'standby' | 'offline';

export const STATUS_STORAGE_KEY = 'atelier-os:mentor-status';
export const ACTIVATION_STORAGE_KEY = 'atelier-os:mentor-activation';

export function loadMentorStatus(): MentorStatus {
  if (typeof window === 'undefined') return 'offline';
  try {
    const raw = localStorage.getItem(STATUS_STORAGE_KEY);
    if (raw === 'online' || raw === 'standby' || raw === 'offline') {
      return raw;
    }
  } catch {}
  return 'offline';
}

export function saveMentorStatus(status: MentorStatus): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STATUS_STORAGE_KEY, status);
  } catch {}
}

export function loadActivationDate(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(ACTIVATION_STORAGE_KEY);
  } catch {}
  return null;
}

export function saveActivationDate(date: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (date === null) {
      localStorage.removeItem(ACTIVATION_STORAGE_KEY);
    } else {
      localStorage.setItem(ACTIVATION_STORAGE_KEY, date);
    }
  } catch {}
}

export function isActivatedToday(): boolean {
  return loadActivationDate() === todayYmd();
}

export function statusLabel(status: MentorStatus): string {
  if (status === 'online') return 'ONLINE';
  if (status === 'standby') return 'STANDBY';
  return 'OFFLINE';
}

export const STATUS_COLORS: Record<MentorStatus, string> = {
  online: '#22c55e',
  standby: '#f59e0b',
  offline: '#71717a',
};
