import { DEFAULT_SKILLS } from './defaults';
import { parseSkillLines } from './markdown';
import { Skill, SkillKey } from './types';

export const SKILLS_STORAGE_KEY = 'atelier-os:skills';
export const SKILLS_VERSION_KEY = 'atelier-os:skills-version';
export const SKILLS_VERSION = 2;

export function loadSkills(): Skill[] {
  if (typeof window === 'undefined') return DEFAULT_SKILLS;
  try {
    const storedVersion = localStorage.getItem(SKILLS_VERSION_KEY);
    if (storedVersion !== String(SKILLS_VERSION)) {
      localStorage.setItem(
        SKILLS_STORAGE_KEY,
        JSON.stringify(DEFAULT_SKILLS)
      );
      localStorage.setItem(SKILLS_VERSION_KEY, String(SKILLS_VERSION));
      return DEFAULT_SKILLS;
    }
    const raw = localStorage.getItem(SKILLS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length) return parsed;
    }
  } catch {}
  return DEFAULT_SKILLS;
}

export function saveSkills(skills: Skill[]): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(SKILLS_STORAGE_KEY, JSON.stringify(skills));
  localStorage.setItem(SKILLS_VERSION_KEY, String(SKILLS_VERSION));
}

function normalizeLabel(label: string): string {
  return label
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const LABEL_TO_KEY: Record<string, SkillKey> = Object.fromEntries(
  DEFAULT_SKILLS.map((s) => [normalizeLabel(s.label), s.key])
);

export interface ApplySkillUpdateResult {
  skills: Skill[];
  changedKeys: SkillKey[];
}

export function applySkillUpdateFromRaw(raw: string): ApplySkillUpdateResult {
  const parsed = parseSkillLines(raw);
  if (parsed.length === 0) {
    return { skills: loadSkills(), changedKeys: [] };
  }

  const current = loadSkills();
  const byKey = new Map(current.map((s) => [s.key, { ...s }]));
  const changedKeys: SkillKey[] = [];

  for (const item of parsed) {
    const key = LABEL_TO_KEY[normalizeLabel(item.label)];
    if (!key) continue;

    const existing = byKey.get(key);
    if (!existing) continue;

    const next: Skill = { ...existing, value: item.value };
    if (existing.value !== item.value) {
      changedKeys.push(key);
    }
    byKey.set(key, next);
  }

  const nextSkills = current.map((s) => byKey.get(s.key) ?? s);
  if (changedKeys.length > 0) saveSkills(nextSkills);

  return { skills: nextSkills, changedKeys };
}
