import type { Language } from './i18n/types';

/**
 * Artistic profile vocabulary — mediums, styles, banner patterns, and the
 * bilingual labels used by the profile editor & public viewer.
 *
 * We intentionally keep these strings OUT of the main dictionary files
 * (`dictionaries/en.ts` / `dictionaries/pl.ts`). The main dictionary must
 * keep exact key parity per language; adding ~80 new keys to both files for
 * a single feature bloats them and makes review harder. This module is the
 * single source of truth for the artistic feature, and bilingual by design.
 */

export interface ArtisticOption {
  id: string;
  en: string;
  pl: string;
}

export const MEDIUM_OPTIONS: ArtisticOption[] = [
  { id: 'digital', en: 'Digital', pl: 'Cyfrowy' },
  { id: 'pencil', en: 'Pencil', pl: 'Ołówek' },
  { id: 'ink', en: 'Ink', pl: 'Tusz' },
  { id: 'watercolor', en: 'Watercolor', pl: 'Akwarela' },
  { id: 'oil', en: 'Oil', pl: 'Olej' },
  { id: 'acrylic', en: 'Acrylic', pl: 'Akryl' },
  { id: 'marker', en: 'Marker', pl: 'Marker' },
  { id: 'pastel', en: 'Pastel', pl: 'Pastel' },
  { id: 'charcoal', en: 'Charcoal', pl: 'Węgiel' },
  { id: 'mixed', en: 'Mixed media', pl: 'Media mieszane' },
];

export const STYLE_OPTIONS: ArtisticOption[] = [
  { id: 'anime', en: 'Anime', pl: 'Anime' },
  { id: 'manga', en: 'Manga', pl: 'Manga' },
  { id: 'semi', en: 'Semi-realistic', pl: 'Semi-realistyczny' },
  { id: 'realistic', en: 'Realistic', pl: 'Realistyczny' },
  { id: 'cartoon', en: 'Cartoon', pl: 'Kreskówka' },
  { id: 'comic', en: 'Comic', pl: 'Komiks' },
  { id: 'chibi', en: 'Chibi', pl: 'Chibi' },
  { id: 'painterly', en: 'Painterly', pl: 'Malarski' },
  { id: 'sketch', en: 'Sketch', pl: 'Szkic' },
  { id: 'concept', en: 'Concept art', pl: 'Concept art' },
  { id: 'pixel', en: 'Pixel art', pl: 'Pixel art' },
  { id: 'vector', en: 'Vector', pl: 'Wektor' },
];

export type BannerPattern =
  | 'none'
  | 'dots'
  | 'grid'
  | 'waves'
  | 'diagonal'
  | 'noise';

export const BANNER_PATTERNS: { id: BannerPattern; en: string; pl: string }[] = [
  { id: 'none', en: 'None', pl: 'Brak' },
  { id: 'dots', en: 'Dots', pl: 'Kropki' },
  { id: 'grid', en: 'Grid', pl: 'Siatka' },
  { id: 'waves', en: 'Waves', pl: 'Fale' },
  { id: 'diagonal', en: 'Diagonal', pl: 'Diagonal' },
  { id: 'noise', en: 'Grain', pl: 'Ziarno' },
];

export function optionLabel(opt: ArtisticOption, language: Language): string {
  return language === 'pl' ? opt.pl : opt.en;
}

export function patternLabel(p: BannerPattern, language: Language): string {
  const found = BANNER_PATTERNS.find((x) => x.id === p);
  if (!found) return p;
  return language === 'pl' ? found.pl : found.en;
}

export function findOption(
  options: ArtisticOption[],
  id: string
): ArtisticOption | undefined {
  return options.find((o) => o.id === id);
}

/**
 * CSS `background-image` value for a banner pattern. The pattern uses
 * `currentColor` — set `color` on the element (with an alpha channel) to tint
 * it, keeping the accent color aligned with the rest of the profile.
 */
export function bannerPatternStyle(pattern: BannerPattern): string {
  switch (pattern) {
    case 'dots':
      return 'radial-gradient(circle, currentColor 1px, transparent 1.5px)';
    case 'grid':
      return (
        'linear-gradient(currentColor 1px, transparent 1px),' +
        'linear-gradient(90deg, currentColor 1px, transparent 1px)'
      );
    case 'waves':
      return (
        'repeating-linear-gradient(45deg, currentColor 0, currentColor 1px,' +
        'transparent 1px, transparent 8px)'
      );
    case 'diagonal':
      return (
        'repeating-linear-gradient(-45deg, currentColor 0, currentColor 1px,' +
        'transparent 1px, transparent 12px)'
      );
    case 'noise':
      return (
        'radial-gradient(circle at 30% 30%, currentColor 0.7px, transparent 1px),' +
        'radial-gradient(circle at 70% 70%, currentColor 0.7px, transparent 1px)'
      );
    case 'none':
    default:
      return 'none';
  }
}

export function bannerPatternSize(pattern: BannerPattern): string {
  switch (pattern) {
    case 'dots':
      return '14px 14px';
    case 'grid':
      return '24px 24px';
    case 'noise':
      return '10px 10px';
    case 'waves':
    case 'diagonal':
    default:
      return 'auto';
  }
}

/**
 * Bilingual UI labels for the profile editor & viewer. Kept in this module so
 * the strings travel with the artistic-options constants they describe.
 */
export interface BilingualLabel {
  en: string;
  pl: string;
}

/**
 * Miękki limit długości nicku (`profiles.display_name`). Egzekwowany w UI
 * przez `maxLength`; kolumna w bazie to `text` bez limitu, więc to jedyne
 * miejsce, które trzyma długość w ryzach. Wpisany również do patcha przez
 * `profile-customizer`, gdzie puste pole zapisujemy jako `null`.
 */
export const DISPLAY_NAME_MAX_LENGTH = 40;

export const PROFILE_UI: Record<string, BilingualLabel> = {
  customize: { en: 'Customize profile', pl: 'Dostosuj profil' },
  save: { en: 'Save profile', pl: 'Zapisz profil' },
  saving: { en: 'Saving…', pl: 'Zapisuję…' },
  saved: { en: 'Profile updated ✓', pl: 'Profil zaktualizowany ✓' },
  saveError: {
    en: 'Could not save profile',
    pl: 'Nie udało się zapisać profilu',
  },
  edit: { en: 'Edit', pl: 'Edytuj' },
  cancel: { en: 'Cancel', pl: 'Anuluj' },
  close: { en: 'Close', pl: 'Zamknij' },
  uploadAvatar: { en: 'Change avatar', pl: 'Zmień avatar' },
  uploadBanner: { en: 'Change banner', pl: 'Zmień banner' },
  removeImage: { en: 'Remove image', pl: 'Usuń obraz' },

  sectionIdentity: { en: 'Identity', pl: 'Tożsamość' },
  sectionIdentityDesc: {
    en: 'Name, tagline, location and links that identify you.',
    pl: 'Nazwa, krótkie motto, lokalizacja i linki, które Cię identyfikują.',
  },
  sectionCraft: { en: 'Craft', pl: 'Warsztat' },
  sectionCraftDesc: {
    en: 'Mediums and styles you work in.',
    pl: 'Media i style, w których pracujesz.',
  },
  sectionInfluences: { en: 'Influences', pl: 'Inspiracje' },
  sectionInfluencesDesc: {
    en: 'Artists, movements, pieces that shaped your eye.',
    pl: 'Artyści, nurty i dzieła, które ukształtowały Twoje oko.',
  },
  sectionAvailability: { en: 'Availability', pl: 'Dostępność' },
  sectionAvailabilityDesc: {
    en: 'Let people know if you take commissions.',
    pl: 'Daj znać, czy przyjmujesz zlecenia.',
  },
  sectionPresentation: { en: 'Presentation', pl: 'Prezentacja' },
  sectionPresentationDesc: {
    en: 'Visual signature of your profile page.',
    pl: 'Wizualny podpis Twojej strony profilu.',
  },
  sectionPinned: { en: 'Pinned work', pl: 'Przypięta praca' },
  sectionPinnedDesc: {
    en: 'Highlight one post on your profile.',
    pl: 'Wyróżnij jeden post na profilu.',
  },
  sectionFeaturedSkills: {
    en: 'Signature skills',
    pl: 'Sygnaturowe umiejętności',
  },
  sectionFeaturedSkillsDesc: {
    en: 'Pick up to 3 skills to emphasize.',
    pl: 'Wybierz do 3 umiejętności do wyróżnienia.',
  },

  displayNameLabel: { en: 'Display name', pl: 'Nazwa wyświetlana' },
  displayNamePlaceholder: { en: 'Your name', pl: 'Twoje imię lub nick' },
  displayNameHint: {
    en: 'Shown on your profile, on posts and in chat.',
    pl: 'Widoczna na profilu, przy postach i w czacie.',
  },
  displayNameEmpty: {
    en: 'No display name yet.',
    pl: 'Brak nazwy wyświetlanej.',
  },
  displayNameTooLong: {
    en: 'Display name can be at most {max} characters.',
    pl: 'Nazwa może mieć maksymalnie {max} znaków.',
  },

  taglineLabel: { en: 'Tagline', pl: 'Motto' },
  taglinePlaceholder: {
    en: 'One line about what you do.',
    pl: 'Jedno zdanie o tym, co robisz.',
  },
  locationLabel: { en: 'Location', pl: 'Lokalizacja' },
  locationPlaceholder: { en: 'City, country', pl: 'Miasto, kraj' },
  websiteLabel: { en: 'Website', pl: 'Strona' },
  websitePlaceholder: { en: 'https://you.com', pl: 'https://ty.pl' },
  instagramLabel: { en: 'Instagram', pl: 'Instagram' },
  instagramPlaceholder: { en: 'your_handle', pl: 'twoj_handle' },
  artstationLabel: { en: 'ArtStation', pl: 'ArtStation' },
  artstationPlaceholder: { en: 'your_handle', pl: 'twoj_handle' },
  mediumsLabel: { en: 'Mediums', pl: 'Media' },
  stylesLabel: { en: 'Styles', pl: 'Style' },
  influencesLabel: { en: 'Influences', pl: 'Inspiracje' },
  influencesPlaceholder: {
    en: 'Urasawa, Moebius, Studio Ghibli…',
    pl: 'Urasawa, Moebius, Studio Ghibli…',
  },
  openForCommissions: {
    en: 'Open for commissions',
    pl: 'Przyjmuję zlecenia',
  },
  openForCommissionsDesc: {
    en: 'A small badge will appear on your profile.',
    pl: 'Na profilu pojawi się mała plakietka.',
  },
  accentLabel: { en: 'Profile accent', pl: 'Akcent profilu' },
  accentDesc: {
    en: 'Highlights on your profile banner.',
    pl: 'Wyróżnienia na bannerze profilu.',
  },
  bannerPatternLabel: { en: 'Banner pattern', pl: 'Wzór bannera' },
  pinnedLabel: { en: 'Pinned post', pl: 'Przypięty post' },
  pinnedNone: { en: 'Not pinned', pl: 'Brak przypiętego' },
  featuredMax: { en: 'Pick up to 3', pl: 'Wybierz do 3' },

  commissionsOpen: {
    en: 'Open for commissions',
    pl: 'Otwarty na zlecenia',
  },
  commissionsClosed: {
    en: 'Not accepting commissions',
    pl: 'Nie przyjmuje zleceń',
  },
  pinnedBadge: { en: 'Pinned', pl: 'Przypięte' },
  featuredBadge: { en: 'Signature', pl: 'Sygnatura' },
  noMediums: { en: 'No mediums yet', pl: 'Brak mediów' },
  noStyles: { en: 'No styles yet', pl: 'Brak stylów' },
  noInfluences: { en: 'No influences yet.', pl: 'Brak inspiracji.' },
  noTagline: {
    en: 'No tagline yet — describe yourself in one line.',
    pl: 'Brak motta — opisz się w jednym zdaniu.',
  },
  yourPosts: { en: 'Your posts', pl: 'Twoje posty' },
  noPosts: {
    en: 'No posts yet. Add work in the Community tab.',
    pl: 'Brak postów. Dodaj pracę w zakładce Społeczność.',
  },
  artistSince: { en: 'Artist since {date}', pl: 'Artysta od {date}' },
  viewProfile: { en: 'View profile', pl: 'Zobacz profil' },
  messageUser: { en: 'Message', pl: 'Napisz wiadomość' },
  inviteFriends: { en: 'Invite to friends', pl: 'Zaproś do znajomych' },
  invitationSent: { en: 'Invitation sent', pl: 'Zaproszenie wysłane' },
  actionError: {
    en: 'Could not perform the action. Try again.',
    pl: 'Nie udało się wykonać akcji. Spróbuj ponownie.',
  },
  skillBars: { en: 'Skill bars', pl: 'Paski umiejętności' },
  streak: { en: 'Streak', pl: 'Seria' },
  days: { en: 'days', pl: 'dni' },
  profileNotFound: { en: 'Profile not found.', pl: 'Nie znaleziono profilu.' },
  loadingProfile: { en: 'Loading profile…', pl: 'Ładowanie profilu…' },
  editOwn: { en: 'Customize my profile', pl: 'Dostosuj mój profil' },
  copyLink: { en: 'Copy link', pl: 'Kopiuj link' },
  copied: { en: 'Link copied', pl: 'Link skopiowany' },
};

export function ta(
  language: Language,
  key: keyof typeof PROFILE_UI,
  vars?: Record<string, string | number>
): string {
  const entry = PROFILE_UI[key];
  if (!entry) return String(key);
  let text = language === 'pl' ? entry.pl : entry.en;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      text = text.split(`{${k}}`).join(String(v));
    }
  }
  return text;
}
