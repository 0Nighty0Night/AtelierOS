/**
 * Polish dictionary. The `Dictionary` type forces an exact key match with the
 * English source, so a missing or extra key fails `tsc`.
 */

import type { Dictionary } from './en';

export const plDictionary: Dictionary = {
  // ---- Common ----
  'common.save': 'Zapisz',
  'common.cancel': 'Anuluj',
  'common.delete': 'Usuń',
  'common.edit': 'Edytuj',
  'common.close': 'Zamknij',
  'common.loading': 'Ładowanie…',
  'common.retry': 'Spróbuj ponownie',
  'common.search': 'Szukaj',
  'common.back': 'Wstecz',
  'common.confirm': 'Potwierdź',
  'common.remove': 'Usuń',
  'common.add': 'Dodaj',
  'common.error': 'Coś poszło nie tak.',
  'common.errorLabel': 'Błąd',
  'common.saving': 'Zapisuję…',
  'common.or': 'lub',
  'common.artist': 'Artysta',
  'common.work': 'Praca',
  'common.noResults': 'Brak wyników.',
  'common.more': 'więcej',

  // ---- Relative time ----
  'time.now': 'teraz',
  'time.min': '{n} min',
  'time.hour': '{n} h',
  'time.day': '{n} d',

  // ---- Navigation ----
  'nav.stats': 'Statystyki',
  'nav.community': 'Społeczność',
  'nav.chat': 'Chat',
  'nav.gallery': 'Galeria',
  'nav.profile': 'Profil',
  'nav.settings': 'Ustawienia',

  // ---- Accessibility ----
  'a11y.profile': 'Profil',
  'a11y.logout': 'Wyloguj',
  'a11y.language': 'Język',
  'a11y.notifications': 'Powiadomienia',
  'a11y.messages': 'Wiadomości',
  'a11y.close': 'Zamknij',
  'a11y.closeNotifications': 'Zamknij powiadomienia',
  'a11y.closeMessages': 'Zamknij wiadomości',
  'a11y.backToList': 'Wróć do listy rozmów',
  'a11y.send': 'Wyślij',

  // ---- Language switcher ----
  'language.label': 'Język',
  'language.hint': 'Język interfejsu zmienia się od razu.',
  'language.en': 'English',
  'language.pl': 'Polski',

  // ---- Status badge ----
  'status.prefix': 'STATUS:',
  'status.online': 'ONLINE',
  'status.standby': 'STANDBY',
  'status.offline': 'OFF',

  // ---- Settings ----
  'settings.module': 'Moduł · 06',
  'settings.title': 'Ustawienia',
  'settings.subtitle':
    'Motyw, provider AI i klucz API. Wszystko synchronizuje się z Twoim kontem.',
  'settings.language': 'Język',
  'settings.providerAi': 'Provider AI',
  'settings.providerAiDesc':
    'Wybierz silnik mentora. Klucz jest szyfrowany (AES-256-GCM) po stronie serwera i nigdy nie trafia do przeglądarki innego urządzenia.',
  'settings.gemini': 'Google Gemini',
  'settings.geminiDesc': 'Domyślny. Wymaga klucza z AI Studio.',
  'settings.groq': 'Groq · Qwen',
  'settings.groqDesc': 'Alternatywa. Bardzo szybki, wspiera obrazy.',
  'settings.keyConfigured': 'Klucz skonfigurowany',
  'settings.noKey': 'Brak klucza',
  'settings.apiKeyLabel': 'Klucz API ({provider})',
  'settings.keyReplacePlaceholder': 'Wklej nowy klucz, aby zastąpić',
  'settings.howToGetKey': 'Jak zdobyć klucz {provider} API?',
  'settings.hideInstructions': 'Ukryj instrukcję',
  'settings.geminiKeyHelpTitle': 'Jak zdobyć klucz Gemini API:',
  'settings.geminiKeyStep1Prefix': 'Otwórz',
  'settings.geminiKeyStep2': 'Zaloguj się kontem Google.',
  'settings.geminiKeyStep3': 'Kliknij Create API key.',
  'settings.geminiKeyStep4': 'Skopiuj klucz (zwykle zaczyna się od AIza).',
  'settings.geminiKeyStep5': 'Wklej go powyżej i zapisz.',
  'settings.groqKeyHelpTitle': 'Jak zdobyć klucz Groq API:',
  'settings.groqKeyStep1Prefix': 'Otwórz',
  'settings.groqKeyStep2': 'Zaloguj się przez Google, GitHub albo email.',
  'settings.groqKeyStep3':
    'Kliknij Create API Key (nazwa dowolna, np. „Atelier OS").',
  'settings.groqKeyStep4':
    'Skopiuj klucz — zaczyna się od gsk_… Pokazuje się tylko raz.',
  'settings.groqKeyStep5': 'Wklej go powyżej i zapisz.',
  'settings.groqKeyHelpNote':
    'Darmowy plan Groq daje dzienny limit requestów i tokenów — wystarczy do codziennych sesji z mentorem. Modele Qwen i Muse Spark obsługują obrazy, więc mentor może oceniać Twoje prace tak samo jak przy Gemini.',
  'settings.modelLabel': 'Model ({provider})',
  'settings.modelHintGemini':
    'gemini-2.5-flash nie działa dla nowych kont Google. Jeśli widzisz błąd 404 — wybierz gemini-3.8-flash.',
  'settings.modelHintGroq':
    'Wszystkie modele Groq obsługują obrazy. Qwen 3.8 to domyślny, Qwen 3.6 i Muse Spark Open to alternatywy.',
  'settings.saveKey': 'Zapisz klucz',
  'settings.saveModel': 'Zapisz model',
  'settings.keySavedOk': 'Klucz zapisany ✓',
  'settings.keyRemoved': 'Klucz usunięty',
  'settings.providerChanged': 'Provider zmieniony na {provider}',
  'settings.keySaveError': 'Nie udało się zapisać klucza',
  'settings.modelSaved': 'Model zapisany',
  'settings.theme': 'Motyw',
  'settings.themeDesc':
    'Motyw steruje jasnością interfejsu, kolorem wiodącym (tint tła i tekstu) oraz gradientem pasków i akcentów. Zapisuje się na Twoim koncie.',
  'settings.themeModeDark': 'ciemny',
  'settings.themeModeLight': 'jasny',
  'settings.customTheme': 'Własny motyw',
  'settings.customThemeActive': 'aktywny',
  'settings.primaryColor': 'Kolor główny',
  'settings.accentColor': 'Kolor dodatkowy',
  'settings.uiMode': 'Tryb interfejsu',
  'settings.light': 'Jasny',
  'settings.dark': 'Ciemny',
  'settings.resetSection': 'Reset / czyszczenie',
  'settings.resetDesc':
    'Operacje nieodwracalne. Profil konta zostaje — zerowane są tylko dane.',
  'settings.resetSkills': 'Zeruj paski umiejętności',
  'settings.resetSkillsDesc':
    'Wszystkie 6 pasków wraca do 0. Profil i galeria zostają.',
  'settings.resettingSkills': 'Resetuję paski…',
  'settings.resetStreak': 'Zeruj serię dni',
  'settings.resetStreakDesc':
    'Seria dni wraca do 0. Następne rysowanie zacznie nową serię od dnia 1.',
  'settings.resettingStreak': 'Resetuję serię…',
  'settings.clearGallery': 'Wyczyść całą galerię',
  'settings.clearGalleryDesc':
    'Usuwa wszystkie zdjęcia z galerii. Opublikowane posty zostają.',
  'settings.clearingGallery': 'Czyszczę galerię…',
  'settings.skillsReset': 'Paski wyzerowane',
  'settings.streakReset': 'Seria wyzerowana',
  'settings.galleryCleared': 'Galeria wyczyszczona',
  'settings.confirmResetSkills':
    'Wyzerować paski umiejętności do 0? Tej operacji nie da się cofnąć.',
  'settings.confirmResetStreak':
    'Wyzerować serię dni? Tej operacji nie da się cofnąć.',
  'settings.confirmClearGallery':
    'Usunąć WSZYSTKIE zdjęcia z galerii? Posty pozostaną, ale stare zdjęcia znikną z biblioteki. Tej operacji nie da się cofnąć.',
  'settings.dbErrorLabel': 'Błąd bazy danych',
  'settings.dbMissingProfiles':
    'Brak tabeli "public.profiles" w bazie Supabase. Uruchom migrację z supabase/migrations/0001_init.sql w Supabase → SQL Editor.',
  'settings.dbPermissionDenied':
    'Brak uprawnień do tabeli profiles. Uruchom migrację z supabase/migrations/0002_profile_visual.sql.',
  'settings.dbMissingGroqColumns':
    'Brak kolumn Groq w tabeli profiles. Uruchom migrację z supabase/migrations/0006_groq.sql.',

  // ---- Support ----
  'support.title': 'Wesprzyj projekt',
  'support.description':
    'Jeśli Atelier OS pomaga Ci w rozwoju rysunku, postaw twórcom kawę. Każda filiżanka utrzymuje projekt przy życiu.',
  'support.button': 'Wesprzyj twórców',

  // ---- Chat ----
  'chat.module': 'Moduł · 03',
  'chat.title': 'Mentor',
  'chat.activationEyebrow': 'System dnia · start',
  'chat.activationTitle': 'Gotów na dzień?',
  'chat.activationDesc':
    'Aktywuj dzisiejszą sesję z mentorem. W każdej chwili możesz ją wstrzymać (STANDBY) albo zakończyć dzień (OFF).',
  'chat.activateDay': 'Aktywuj dzień',
  'chat.activating': 'Aktywuję…',
  'chat.resume': 'WZNÓW',
  'chat.standby': 'STANDBY',
  'chat.off': 'OFF',
  'chat.pausedBanner':
    'Sesja wstrzymana — kliknij WZNÓW, aby kontynuować.',
  'chat.subtitle':
    'Twoje centrum artystyczne. Wyślij zdjęcie pracy — mentor oceni ją w skali 1-10 i automatycznie zaktualizuje paski umiejętności.',
  'chat.pausedTitle': 'Sesja wstrzymana',
  'chat.readyTitle': 'Gotów do pracy?',
  'chat.pausedHint': 'Kliknij WZNÓW, aby wrócić do sesji.',
  'chat.readyHint': 'Wyślij zdjęcie pracy albo napisz własne pytanie.',
  'chat.placeholder': 'Napisz wiadomość…',
  'chat.pausedPlaceholder': 'Sesja wstrzymana — kliknij WZNÓW',
  'chat.attachPlaceholder': 'Dodaj opis załącznika (opcjonalnie)…',
  'chat.send': 'Wyślij',
  'chat.thinking': 'pisze…',
  'chat.attach': 'Dołącz zdjęcie pracy',
  'chat.removeAttachment': 'Usuń załącznik',
  'chat.attachment': 'Załącznik {n}',
  'chat.suggestionTask': 'Daj zadanie na dziś',
  'chat.suggestionWip': 'Przegląd WIP',
  'chat.suggestionIdea': 'Pomysł na postać',
  'chat.unknownError': 'Nieznany błąd',
  'chat.apiError': 'Błąd API',
  'chat.loadingMentor': 'Ładowanie mentora…',
  'chat.skipNotImage': 'Pomijam plik: to nie jest obraz.',
  'chat.skipTooLarge': 'Pomijam plik: przekracza 20 MB.',
  'chat.workType.label': 'Typ pracy',
  'chat.workType.finished': 'Skończona',
  'chat.workType.wip': 'WIP',
  'chat.workType.exercise': 'Ćwiczenie',
  'chat.workType.hint': 'Paski aktualizują się tylko dla skończonej pracy.',

  // ---- Stats ----
  'stats.module': 'Moduł · 01',
  'stats.title': 'Diagnostyka umiejętności',
  'stats.subtitle':
    'Twoja baza startowa w skali 0–100. Paski aktualizuje wyłącznie mentor AI — automatycznie po każdym wysłanym zdjęciu pracy.',
  'stats.greetingMorning': 'Dzień dobry',
  'stats.greetingAfternoon': 'Cześć',
  'stats.greetingEvening': 'Dobry wieczór',
  'stats.greetingNight': 'Nocna pracownia',
  'stats.friendsThoughtsTitle': 'Myśli znajomych',
  'stats.rank': 'Ranga',
  'stats.average': 'Średnia',
  'stats.streak': 'Seria dni',
  'stats.streakActive': 'dzień aktywny',
  'stats.streakRisk': 'utrzymaj serię',
  'stats.streakBroken': 'seria przerwana',
  'stats.streakStart': 'zacznij serię',
  'stats.days': 'dni',
  'stats.mentorNote':
    'paski ustawia mentor AI · automatycznie po każdym zdjęciu pracy',
  'stats.skills': 'Umiejętności',
  'stats.quickActions': 'Szybkie akcje',
  'stats.onDemand': 'mentor · on demand',
  'stats.actionTask': 'Daj zadanie na dziś',
  'stats.actionWip': 'Przegląd WIP',
  'stats.actionIdea': 'Pomysł na postać',
  'stats.lastWork': 'Ostatnia praca',

  // ---- Gallery ----
  'gallery.module': 'Moduł · 04',
  'gallery.title': 'Galeria prac',
  'gallery.subtitle':
    'Zdjęcia trafiają tu automatycznie, gdy wyślesz je mentorowi w czacie. Każda praca ma opinię mentora i oceny 1/10 w 6 kategoriach.',
  'gallery.emptyTitle': 'Pusta galeria',
  'gallery.emptyDesc':
    'Wyślij pierwsze zdjęcie do mentora w zakładce Chat — pojawi się tu automatycznie.',
  'gallery.imageError': 'Nie udało się załadować',
  'gallery.noReview': 'bez opinii mentora',
  'gallery.removeAria': 'Usuń {name}',
  'gallery.showMore': 'Pokaż więcej',

  // ---- Gallery picker ----
  'galleryPicker.title': 'Wybierz z galerii',
  'galleryPicker.loading': 'Ładowanie galerii…',
  'galleryPicker.empty':
    'Brak prac w galerii. Wyślij zdjęcie do mentora w zakładce Chat — trafi tutaj automatycznie.',
  'galleryPicker.mentorBadge': '✓ mentor',
  'galleryPicker.addCount': 'Dodaj ({n})',

  // ---- Community ----
  'community.module': 'Moduł · 02',
  'community.title': 'Społeczność',
  'community.subtitle':
    'Prace społeczności, ich ocena mentora oraz serduszka i komentarze. Wyszukaj artystę po nazwie.',
  'community.addWork': 'Dodaj pracę',
  'community.sortNew': 'Nowe',
  'community.sortHot': 'Gorące',
  'community.sortRandom': 'Losowe',
  'community.searchPlaceholder': 'Nazwa artysty (min. 2 znaki)…',
  'community.closeSearch': 'Zamknij wyszukiwanie',
  'community.searching': 'szuka…',
  'community.emptyTitle': 'Pusta tablica',
  'community.emptyDesc': 'Bądź pierwszy — dodaj swoją pracę.',
  'community.dbErrorLabel': 'Błąd bazy danych',

  // ---- Profile ----
  'profile.module': 'Moduł · 05',
  'profile.title': 'Profil',
  'profile.loading': 'Ładowanie profilu…',
  'profile.loadingPosts': 'Ładowanie postów…',
  'profile.loadFailedTitle': 'Nie udało się wczytać profilu',
  'profile.loadFailedHint':
    'Jesteś zalogowany, ale profil nie został odczytany z bazy. Najczęstsza przyczyna: migracja 0010_profile_artistic.sql nie została jeszcze uruchomiona. Otwórz Supabase → SQL Editor, wklej cały plik, kliknij Run i spróbuj ponownie.',
  'profile.changeBanner': 'Zmień banner',
  'profile.changeAvatar': 'Zmień avatar',
  'profile.editProfile': 'Edytuj profil',
  'profile.namePlaceholder': 'Twoje imię',
  'profile.bio': 'Bio',
  'profile.bioPlaceholder':
    'Opowiedz coś o swojej drodze artystycznej, stylu, inspiracjach…',
  'profile.noBio': 'Brak bio. Kliknij Edytuj profil, aby dodać.',
  'profile.mentorLive': 'mentor · live',
  'profile.yourPosts': 'Twoje posty',
  'profile.publicationOne': '1 publikacja',
  'profile.publicationMany': '{n} publikacji',
  'profile.noPostsTitle': 'Nic jeszcze nie ma',
  'profile.noPostsDesc':
    'Dodaj pracę w zakładce Społeczność, żeby pojawiła się tutaj.',
  'profile.noCaption': 'bez opisu',
  'profile.captionPlaceholder': 'Opis pracy (opcjonalny)…',
  'profile.captionNote': 'zdjęcie i ocena mentora pozostają bez zmian',
  'profile.editPostAria': 'Edytuj opis posta',
  'profile.deletePostAria': 'Usuń post',
  'profile.confirmDeletePost':
    'Usunąć ten post? Zniknie ze społeczności i z Twojego profilu. Tej operacji nie da się cofnąć.',
  'profile.postLoadingFailure': 'Nie udało się zapisać opisu.',
  'profile.postDeleteFailure': 'Nie udało się usunąć posta.',
  'profile.saveError': 'Nie udało się zapisać.',
  'profile.notAnImage': 'Wybrany plik nie jest obrazem.',
  'profile.fileTooLarge': 'Plik jest za duży (max 20 MB przed kompresją).',
  'profile.fileReadError': 'Nie udało się odczytać pliku.',
  'profile.invalidImage': 'Nieprawidłowy plik obrazu.',
  'profile.canvasUnsupported': 'Canvas nie jest wspierany w tej przeglądarce.',

  // ---- Auth ----
  'auth.login': 'Zaloguj się',
  'auth.register': 'Zarejestruj się',
  'auth.email': 'Email',
  'auth.password': 'Hasło',
  'auth.signOut': 'Wyloguj',
  'auth.loginTitle': 'Zaloguj się',
  'auth.loginSubtitle': 'Wróć do swojej pracowni.',
  'auth.registerTitle': 'Utwórz konto',
  'auth.registerSubtitle': 'Zacznij od czystej kartki.',
  'auth.googleSignIn': 'Zaloguj się przez Google',
  'auth.googleSignUp': 'Zarejestruj się przez Google',
  'auth.signingIn': 'Loguję…',
  'auth.creatingAccount': 'Tworzę konto…',
  'auth.passwordRepeat': 'Powtórz hasło',
  'auth.passwordMin': 'min. 8 znaków',
  'auth.passwordMismatch': 'Hasła nie są takie same.',
  'auth.passwordTooShort': 'Hasło musi mieć co najmniej 8 znaków.',
  'auth.noAccount': 'Nie masz konta?',
  'auth.haveAccount': 'Masz już konto?',
  'auth.geminiKeyLabel': 'Klucz Gemini API (opcjonalny)',
  'auth.geminiKeyPlaceholder':
    'AIza… (możesz dodać później w Ustawieniach)',
  'auth.keyHelpToggleShow': 'jak zdobyć?',
  'auth.keyHelpToggleHide': 'ukryj',
  'auth.geminiKeyHelpTitle': 'Jak zdobyć klucz Gemini API:',
  'auth.geminiKeyHelpStep1Prefix': 'Wejdź na',
  'auth.geminiKeyHelpStep2': 'Zaloguj się kontem Google.',
  'auth.geminiKeyHelpStep3': 'Kliknij Create API key.',
  'auth.geminiKeyHelpStep4': 'Skopiuj klucz (zwykle zaczyna się od AIza).',
  'auth.geminiKeyHelpStep5': 'Wklej go tutaj lub później w Ustawieniach.',
  'auth.geminiKeyHelpNote':
    'Klucz jest szyfrowany po stronie serwera — nigdy nie trafi do przeglądarki innego urządzenia.',
  'auth.emailConfirmSent':
    'Konto utworzone. Sprawdź skrzynkę i kliknij link potwierdzający.',
  'auth.errorAuth': 'Nie udało się zalogować. Spróbuj ponownie.',
  'authGate.loading': 'Ładowanie…',

  // ---- Day system animations ----
  'anim.activation': 'system dnia · start',
  'anim.deactivation': 'system dnia · koniec',

  // ---- Review card ----
  'reviewCard.title': 'Opinia mentora · ocena pracy',

  // ---- Post page ----
  'post.module': 'Post · komentarze',
  'post.author': 'Autor:',
  'post.loading': 'Ładowanie posta…',
  'post.notFound': 'Nie znaleziono posta — mógł zostać usunięty.',

  // ---- Post card ----
  'postCard.mentorReview': 'Opinia mentora · ocena pracy',
  'postCard.noMentorReview': 'brak opinii mentora',
  'postCard.loadingComments': 'Ładowanie komentarzy…',
  'postCard.noComments': 'Brak komentarzy. Napisz pierwszy.',
  'postCard.commentPlaceholder': 'Napisz komentarz…',
  'postCard.addCommentAria': 'Dodaj komentarz',
  'postCard.likeAria': 'Polub pracę',
  'postCard.unlikeAria': 'Usuń polubienie',
  'postCard.menuAria': 'Opcje posta',
  'postCard.copyLink': 'Kopiuj link',
  'postCard.copied': 'Link skopiowany',
  'postCard.openPost': 'Otwórz post',
  'postCard.deletePost': 'Usuń post',
  'postCard.confirmDelete': 'Usunąć ten post? Tej operacji nie da się cofnąć.',
  'postCard.showReview': 'Pokaż opinię mentora',
  'postCard.hideReview': 'Ukryj opinię mentora',
  'postCard.viewComments': 'Zobacz komentarze ({n})',
  'postCard.likesOne': '1 polubienie',
  'postCard.likesFew': '{n} polubienia',
  'postCard.likesMany': '{n} polubień',
  'postCard.commentsAria': 'Komentarze',
  'postCard.shareAria': 'Udostępnij',

  // ---- New post page ----
  'communityNew.title': 'Nowa praca',
  'communityNew.pickFromGallery': 'Wybierz zdjęcie z galerii',
  'communityNew.pickHint':
    'Zdjęcia trafiają do galerii automatycznie, gdy wyślesz je mentorowi w czacie.',
  'communityNew.removePhoto': 'Usuń zdjęcie',
  'communityNew.captionLabel': 'Opis (opcjonalny)',
  'communityNew.captionPlaceholder': 'Co to za praca? Co ćwiczyłeś?',
  'communityNew.whatOthersSee': 'Co zobaczą inni?',
  'communityNew.fromGallery': 'z galerii',
  'communityNew.withReview': 'Zdjęcie + nagłówek mentora + 6 ocen 1/10.',
  'communityNew.withoutReview':
    'Zdjęcie bez opinii mentora. Wyślij je najpierw w czacie, żeby dołączyć ocenę.',
  'communityNew.needImage': 'Wybierz zdjęcie z galerii.',
  'communityNew.publish': 'Opublikuj',
  'communityNew.publishing': 'Publikuję…',

  // ---- Public profile ----
  'publicProfile.artistProfile': 'Profil artysty',
  'publicProfile.loading': 'Ładowanie profilu…',
  'publicProfile.notFound': 'Nie znaleziono profilu.',
  'publicProfile.editMyProfile': 'Edytuj mój profil',
  'publicProfile.message': 'Napisz wiadomość',
  'publicProfile.inviteFriends': 'Zaproś do znajomych',
  'publicProfile.invitationSent': 'Zaproszenie wysłane',
  'publicProfile.acceptInvite': 'Akceptuj zaproszenie',
  'publicProfile.decline': 'Odrzuć',
  'publicProfile.actionError': 'Nie udało się wykonać akcji. Spróbuj ponownie.',
  'publicProfile.noBio': 'Brak bio.',
  'publicProfile.works': 'Prace',
  'publicProfile.noWorks': 'Ten artysta nie dodał jeszcze żadnej pracy.',
  'publicProfile.postOne': '1 post',
  'publicProfile.postMany': '{n} postów',

  // ---- Skills ----
  'skill.anatomy': 'Anatomia i proporcje',
  'skill.pose': 'Poza, ruch i gest',
  'skill.line': 'Linia i cleanup',
  'skill.color': 'Kolor i klimat',
  'skill.light': 'Światłocień i bryła',
  'skill.detail': 'Detal, ubiór i styl',

  // ---- Ranks ----
  'rank.void.name': 'Pustka',
  'rank.void.description': 'pierwsze kroki, czysta kartka',
  'rank.adept.name': 'Adept',
  'rank.adept.description': 'kiełkujące podstawy',
  'rank.apprentice.name': 'Czeladnik',
  'rank.apprentice.description': 'linia się stabilizuje',
  'rank.craftsman.name': 'Rzemieślnik',
  'rank.craftsman.description': 'świadome podstawy',
  'rank.artist.name': 'Artysta',
  'rank.artist.description': 'kontrolowana praca',
  'rank.master.name': 'Mistrz',
  'rank.master.description': 'dopracowany detal',
  'rank.virtuoso.name': 'Wirtuoz',
  'rank.virtuoso.description': 'poziom profesjonalny',
  'rank.legend.name': 'Legenda',
  'rank.legend.description': 'mistrzostwo w stylu',

  // ---- Themes ----
  'theme.atelier.name': 'Atelier',
  'theme.atelier.description': 'ochra i terakota na ciepłym papierze',
  'theme.midnight.name': 'Midnight Ink',
  'theme.midnight.description': 'stalowy błękit i fiolet nocy',
  'theme.sakura.name': 'Sakura',
  'theme.sakura.description': 'pudrowy róż i jaśmin',
  'theme.forest.name': 'Forest',
  'theme.forest.description': 'mech i jasna limonka',
  'theme.palette.name': 'Palette',
  'theme.palette.description': 'bursztyn i elektryczny fiolet',
  'theme.custom.name': 'Własny',
  'theme.custom.description': 'twoja własna paleta',

  // ---- Social hub ----
  'social.notifications': 'Powiadomienia',
  'social.notificationsTitle': 'Historia',
  'social.noNotifications':
    'Brak powiadomień. Polubienia, komentarze i zaproszenia pojawią się tutaj.',
  'social.openPost': 'Otwórz post',
  'social.accept': 'Akceptuj',
  'social.decline': 'Odrzuć',
  'social.openChat': 'Otwórz rozmowę',
  'social.messages': 'Wiadomości',
  'social.conversations': 'Rozmowy',
  'social.conversation': 'rozmowa',
  'social.noConversations':
    'Nie masz jeszcze rozmów. Wejdź w profil artysty ze Społeczności i wyślij zaproszenie do znajomych — po akceptacji możecie pisać.',
  'social.loadingThread': 'Ładowanie…',
  'social.emptyThread': 'Brak wiadomości — napisz pierwszą.',
  'social.placeholder': 'Napisz wiadomość…',
  'social.notifLike': '{who} polubił Twoją pracę.',
  'social.notifComment': '{who} skomentował: „{preview}"',
  'social.notifCommentNoPreview': '{who} skomentował Twoją pracę.',
  'social.notifFriendRequest': '{who} zaprasza Cię do znajomych.',
  'social.notifFriendAccept': '{who} zaakceptował Twoje zaproszenie.',
  'social.notifMessage': '{who}: {preview}',
  'social.notifMessageNoPreview': '{who} wysłał wiadomość.',
  'social.notifDefault': 'Nowe powiadomienie.',

  // ---- Thoughts ("myśli", 24h jak notatki Messenger/Instagram) ----
  'thoughts.sectionTitle': 'Twoja myśl',
  'thoughts.profileTitle': 'Myśl',
  'thoughts.composerPlaceholder': 'Podziel się myślą (24 h)…',
  'thoughts.publish': 'Opublikuj',
  'thoughts.publishing': 'Publikuję…',
  'thoughts.delete': 'Usuń myśl',
  'thoughts.remaining': 'pozostało {time}',
  'thoughts.expired': 'wygasła',
  'thoughts.hint':
    'Znajomi widzą ją w panelu Znajomi i na Twoim profilu. Znika po 24 godzinach.',
  'thoughts.publishError': 'Nie udało się opublikować myśli.',
  'thoughts.deleteError': 'Nie udało się usunąć myśli.',

  // ---- Friends rail ----
  'friendsRail.title': 'Znajomi',
  'friendsRail.open': 'Otwórz panel znajomych',
  'friendsRail.close': 'Zamknij panel znajomych',
  'friendsRail.empty':
    'Brak znajomych. Wyślij zaproszenia z zakładki Społeczność.',
  'friendsRail.loading': 'Ładowanie znajomych…',
  'friendsRail.messageAria': 'Napisz do {name}',
  'friendsRail.profileAria': 'Otwórz profil {name}',
  'friendsRail.thoughtNone': 'brak myśli',
  'friendsRail.refresh': 'Odśwież listę znajomych',
};
