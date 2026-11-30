import type { WorkType } from './work-type';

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

export interface ChatImage {
  mimeType: string;
  dataBase64: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  images?: ChatImage[];
  /**
   * Typ pracy zadeklarowany przez użytkownika przy wysyłce zdjęcia.
   * `undefined` dla wiadomości assistant, wiadomości bez zdjęcia oraz
   * historycznych wpisów sprzed migracji (kolumna `chat_messages.work_type`
   * jest nullable).
   */
  workType?: WorkType;
}
