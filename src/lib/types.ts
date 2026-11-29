export type SkillKey =
  | 'anatomy'
  | 'pose'
  | 'line'
  | 'color'
  | 'light'
  | 'detail';

export interface Skill {
  key: SkillKey;
  label: string;
  value: number;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}
