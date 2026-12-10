/**
 * English dictionary — the source of truth for translation keys.
 *
 * `Dictionary` is derived from this object, so every other language must
 * provide exactly these keys (enforced by the compiler). Adding a string means
 * adding it here first.
 *
 * Rank/theme labels are keyed by their runtime id (see rankNameKey in
 * src/lib/i18n/index.ts) so a new entry only needs new keys here.
 */

const en = {
  // ---- Common ----
  'common.save': 'Save',
  'common.cancel': 'Cancel',
  'common.delete': 'Delete',
  'common.edit': 'Edit',
  'common.close': 'Close',
  'common.loading': 'Loading…',
  'common.retry': 'Try again',
  'common.search': 'Search',
  'common.back': 'Back',
  'common.confirm': 'Confirm',
  'common.remove': 'Remove',
  'common.add': 'Add',
  'common.error': 'Something went wrong.',
  'common.errorLabel': 'Error',
  'common.saving': 'Saving…',
  'common.or': 'or',
  'common.artist': 'Artist',
  'common.work': 'Work',
  'common.noResults': 'No results.',
  'common.more': 'more',

  // ---- Relative time ----
  'time.now': 'now',
  'time.min': '{n} min',
  'time.hour': '{n} h',
  'time.day': '{n} d',

  // ---- Home page (strona główna) ----
  'home.eyebrow': 'Atelier OS',
  'home.issuePrefix': 'Issue',
  'home.greetingMorning': 'Good morning',
  'home.greetingAfternoon': 'Good afternoon',
  'home.greetingEvening': 'Good evening',
  'home.greetingNight': 'Late studio',
  'home.heroTitlePrefix': 'A small studio',
  'home.heroTitleUnderline': 'on paper',
  'home.heroSubtitle':
    'A mentor, a practice journal and a gallery — made for people who draw a little every day. No noise, no leaderboards, just paper.',
  'home.heroCta': 'Enter the studio',
  'home.heroCtaSecondary': 'Read the manifesto',

  'home.todayEyebrow': 'Today at the atelier',
  'home.promptEyebrow': 'Prompt of the day',
  'home.promptHint': 'Copy it, start a sketch.',
  'home.promptCopy': 'Copy prompt',
  'home.promptCopied': 'Copied ✓',

  'home.prompt.1': 'Draw hands in motion — capture the gesture, not the shape.',
  'home.prompt.2': 'Sketch one figure in three poses: rest, effort, dance.',
  'home.prompt.3':
    'Close your eyes, remember a patch of floor. Draw it from memory.',
  'home.prompt.4': 'Capture morning in a single color.',
  'home.prompt.5':
    'Find the curve that tells the whole story. Draw only that.',
  'home.prompt.6':
    'An ugly sketch with heart — do not judge, do not censor.',

  'home.wallEyebrow': 'The sketch wall',
  'home.wallTitle': 'Three openings',
  'home.wallSubtitle':
    'One from the gallery, one from the community, one from the mentor — pick where you enter.',

  'home.wall.galleryEyebrow': 'Gallery · Module 04',
  'home.wall.galleryTitle': 'Works on the wall',
  'home.wall.galleryBody':
    'See what others are making — finished pieces with a mentor review attached.',
  'home.wall.galleryCta': 'Open the gallery',

  'home.wall.communityEyebrow': 'Community · Module 02',
  'home.wall.communityTitle': 'The artists board',
  'home.wall.communityBody':
    'Hearts, comments and works in one rhythm. Find your crowd.',
  'home.wall.communityCta': 'Join the board',

  'home.wall.chatEyebrow': 'Mentor · Module 03',
  'home.wall.chatTitle': 'A session with the mentor',
  'home.wall.chatBody':
    'Send a photo of your work and get a 1/10 review across six skills.',
  'home.wall.chatCta': 'Open the mentor',

  'home.mentorEyebrow': 'From the mentor',
  'home.mentorQuote':
    'The line does not need to be perfect. It needs to be yours. The rest will come.',
  'home.mentorAttribution': '— your mentor, this evening',

  'home.boardEyebrow': 'Notice board',
  'home.boardSubtitle': 'Announcements and small fragments',
  'home.board.item1Title': 'Figure drawing this Friday',
  'home.board.item1Body':
    'Three seats left in the studio — bring charcoal.',
  'home.board.item1When': 'Yesterday',
  'home.board.item2Title': 'New palette in "Palette" theme',
  'home.board.item2Body': 'Terracotta and wine — check it in Settings.',
  'home.board.item2When': '3 days ago',
  'home.board.item3Title': 'Spring gallery cleanup',
  'home.board.item3Body':
    'Nothing is lost. We are just sweeping up the paper.',
  'home.board.item3When': '5 days ago',

  // ---- Home: challenge of the week (community ritual, a nod to Inktober) ----
  'home.challengeEyebrow': 'Challenge of the week',
  'home.challengeTitle': 'A weekly dare',
  'home.challengeBody':
    'One practice, taken together. Draw it, post it with the tag and see what the group does.',
  'home.challengeWeek': 'Week {n}',
  'home.challengeTag': '#handsinmotion',
  'home.challengeCta': 'Join the challenge',

  // ---- Home: studio notes (three short editorial fragments) ----
  'home.notesEyebrow': 'Studio notes',
  'home.notesTitle': 'Fragments from the desk',
  'home.notesSubtitle':
    'Three small notes from the studio — read one between sketches.',
  'home.notes.item1Title': 'On ugly sketches',
  'home.notes.item1Body':
    'The sketch that embarrasses you is often the one that teaches the most. Keep going before you judge.',
  'home.notes.item1Tag': 'practice',
  'home.notes.item2Title': 'One gesture a day',
  'home.notes.item2Body':
    'Hands, feet, a shoulder line. One gesture a day for thirty days and the line begins to live on its own.',
  'home.notes.item2Tag': 'habit',
  'home.notes.item3Title': 'Copy the old masters',
  'home.notes.item3Body':
    'Not to match them — to feel where their hand hesitated. The mistakes in a copy are yours.',
  'home.notes.item3Tag': 'study',

  'home.manifestoEyebrow': 'Manifesto',
  'home.manifestoTitle': 'What we believe',
  'home.manifestoBody':
    'Atelier OS was born from the conviction that drawing is not a profession but a practice. There are no leaderboards or races for likes here. There are only bars that see progress, a mentor who knows what to suggest, and paper that does not judge. Every day begins with a single gesture. That is enough.',
  'home.manifestoFooter': '— the atelier',

  'home.ctaEyebrow': 'One last thing',
  'home.ctaTitle': 'Ready to work?',
  'home.ctaBody':
    'Send a photo of your work and let the mentor see it. Every finished piece teaches something.',
  'home.ctaPrimary': 'Open the mentor',
  'home.ctaSecondary': 'Add a work',

  // ---- Navigation ----
  'nav.stats': 'Stats',
  'nav.community': 'Community',
  'nav.chat': 'Chat',
  'nav.gallery': 'Gallery',
  'nav.profile': 'Profile',
  'nav.settings': 'Settings',
  'nav.artistCard': 'Card',

  // ---- Accessibility ----
  'a11y.profile': 'Profile',
  'a11y.logout': 'Sign out',
  'a11y.language': 'Language',
  'a11y.notifications': 'Notifications',
  'a11y.messages': 'Messages',
  'a11y.close': 'Close',
  'a11y.closeNotifications': 'Close notifications',
  'a11y.closeMessages': 'Close messages',
  'a11y.backToList': 'Back to conversations',
  'a11y.send': 'Send',

  // ---- Language switcher ----
  'language.label': 'Language',
  'language.hint': 'The interface language changes immediately.',
  'language.en': 'English',
  'language.pl': 'Polski',

  // ---- Status badge ----
  'status.prefix': 'STATUS:',
  'status.online': 'ONLINE',
  'status.standby': 'STANDBY',
  'status.offline': 'OFF',

  // ---- Settings ----
  'settings.module': 'Module · 06',
  'settings.title': 'Settings',
  'settings.subtitle':
    'Theme, AI provider, and API key. Everything syncs with your account.',
  'settings.language': 'Language',
  'settings.providerAi': 'AI provider',
  'settings.providerAiDesc':
    'Choose the mentor engine. The key is encrypted (AES-256-GCM) server-side and never reaches another device.',
  'settings.gemini': 'Google Gemini',
  'settings.geminiDesc': 'Default. Requires an AI Studio key.',
  'settings.groq': 'Groq · Qwen',
  'settings.groqDesc': 'Alternative. Very fast, supports images.',
  'settings.keyConfigured': 'Key configured',
  'settings.noKey': 'No key',
  'settings.apiKeyLabel': 'API key ({provider})',
  'settings.keyReplacePlaceholder': 'Paste a new key to replace',
  'settings.howToGetKey': 'How to get a {provider} API key?',
  'settings.hideInstructions': 'Hide instructions',
  'settings.geminiKeyHelpTitle': 'How to get a Gemini API key:',
  'settings.geminiKeyStep1Prefix': 'Open',
  'settings.geminiKeyHelpStep2': 'Sign in with your Google account.',
  'settings.geminiKeyHelpStep3': 'Click Create API key.',
  'settings.geminiKeyHelpStep4': 'Copy the key (usually starts with AIza).',
  'settings.geminiKeyHelpStep5': 'Paste it above and save.',
  'settings.groqKeyHelpTitle': 'How to get a Groq API key:',
  'settings.groqKeyStep1Prefix': 'Open',
  'settings.groqKeyHelpStep2': 'Sign in with Google, GitHub, or email.',
  'settings.groqKeyHelpStep3':
    'Click Create API Key (any name, e.g. "Atelier OS").',
  'settings.groqKeyHelpStep4':
    'Copy the key — starts with gsk_… It is shown only once.',
  'settings.groqKeyHelpStep5': 'Paste it above and save.',
  'settings.groqKeyHelpNote':
    'The Groq free tier has a daily request and token limit — enough for daily mentor sessions. Qwen and Muse Spark support images, so the mentor can review your work just like with Gemini.',
  'settings.modelLabel': 'Model ({provider})',
  'settings.modelHintGemini':
    'gemini-2.5-flash does not work for new Google accounts. If you see a 404 error, choose gemini-3.8-flash.',
  'settings.modelHintGroq':
    'All Groq models support images. Qwen 3.8 is the default; Qwen 3.6 and Muse Spark Open are alternatives.',
  'settings.saveKey': 'Save key',
  'settings.saveModel': 'Save model',
  'settings.keySavedOk': 'Key saved ✓',
  'settings.keyRemoved': 'Key removed',
  'settings.providerChanged': 'Provider changed to {provider}',
  'settings.keySaveError': 'Could not save the key',
  'settings.modelSaved': 'Model saved',
  'settings.password': 'Password',
  'settings.passwordDesc': 'Changing it signs out every other device.',
  'settings.currentPassword': 'Current password',
  'settings.newPassword': 'New password',
  'settings.newPasswordRepeat': 'Confirm new password',
  'settings.changePassword': 'Change password',
  'settings.changingPassword': 'Changing…',
  'settings.passwordChanged': 'Password changed',
  'settings.passwordWrong': 'The current password is incorrect.',
  'settings.passwordMismatch': 'The new passwords do not match.',
  'settings.passwordTooShort':
    'The new password must be at least 8 characters.',
  'settings.passwordSame': 'The new password must differ from the current one.',
  'settings.passwordError': 'Could not change the password.',
  'settings.passwordNoEmail':
    'This account signs in through Google — there is no password to change.',
  'settings.theme': 'Theme',
  'settings.themeDesc':
    'The theme controls interface brightness, the primary (tint of background and text), and the gradients of bars and accents. Saved to your account.',
  'settings.themeModeDark': 'dark',
  'settings.themeModeLight': 'light',
  'settings.customTheme': 'Custom theme',
  'settings.customThemeActive': 'active',
  'settings.primaryColor': 'Primary color',
  'settings.accentColor': 'Accent color',
  'settings.uiMode': 'Interface mode',
  'settings.light': 'Light',
  'settings.dark': 'Dark',
  'settings.resetSection': 'Reset / cleanup',
  'settings.resetDesc':
    'Irreversible operations. Your account profile stays — only the data is zeroed out.',
  'settings.resetSkills': 'Reset skill bars',
  'settings.resetSkillsDesc':
    'All 6 bars return to 0. Profile and gallery stay.',
  'settings.resettingSkills': 'Resetting bars…',
  'settings.resetStreak': 'Reset day streak',
  'settings.resetStreakDesc':
    'The day streak returns to 0. The next drawing session starts a new streak from day 1.',
  'settings.resettingStreak': 'Resetting streak…',
  'settings.clearGallery': 'Clear the entire gallery',
  'settings.clearGalleryDesc':
    'Removes all photos from the gallery. Published posts remain.',
  'settings.clearingGallery': 'Clearing gallery…',
  'settings.skillsReset': 'Bars reset',
  'settings.streakReset': 'Streak reset',
  'settings.galleryCleared': 'Gallery cleared',
  'settings.confirmResetSkills':
    'Reset skill bars to 0? This cannot be undone.',
  'settings.confirmResetStreak':
    'Reset the day streak? This cannot be undone.',
  'settings.confirmClearGallery':
    'Delete ALL photos from the gallery? Posts remain, but old photos disappear from the library. This cannot be undone.',
  'settings.dbErrorLabel': 'Database error',
  'settings.dbMissingProfiles':
    'The public.profiles table is missing in Supabase. Run the migration from supabase/migrations/0001_init.sql in Supabase → SQL Editor.',
  'settings.dbPermissionDenied':
    'No permission on the profiles table. Run the migration from supabase/migrations/0002_profile_visual.sql.',
  'settings.dbMissingGroqColumns':
    'Groq columns are missing from the profiles table. Run the migration from supabase/migrations/0006_groq.sql.',

  // ---- Support ----
  'support.title': 'Support the project',
  'support.description':
    'If Atelier OS helps your practice, consider buying the developers a coffee. Every cup keeps the project alive.',
  'support.button': 'Fund the developers',

  // ---- Chat ----
  'chat.module': 'Module · 03',
  'chat.title': 'Mentor',
  'chat.activationEyebrow': 'Day system · start',
  'chat.activationTitle': 'Ready for the day?',
  'chat.activationDesc':
    "Activate today's mentor session. You can pause it anytime (STANDBY) or end the day (OFF).",
  'chat.activateDay': 'Activate day',
  'chat.activating': 'Activating…',
  'chat.resume': 'RESUME',
  'chat.standby': 'STANDBY',
  'chat.off': 'OFF',
  'chat.pausedBanner': 'Session paused — click RESUME to continue.',
  'chat.subtitle':
    'Your artistic center. Send a photo of your work — the mentor reviews it on a 1-10 scale and updates your skill bars automatically.',
  'chat.pausedTitle': 'Session paused',
  'chat.readyTitle': 'Ready to work?',
  'chat.pausedHint': 'Click RESUME to return to the session.',
  'chat.readyHint': 'Send a photo of your work or write your own question.',
  'chat.placeholder': 'Write a message…',
  'chat.pausedPlaceholder': 'Session paused — click RESUME',
  'chat.attachPlaceholder': 'Add a description (optional)…',
  'chat.send': 'Send',
  'chat.thinking': 'thinking…',
  'chat.attach': 'Attach a photo of your work',
  'chat.removeAttachment': 'Remove attachment',
  'chat.attachment': 'Attachment {n}',
  'chat.suggestionTask': "Give me today's task",
  'chat.suggestionWip': 'WIP review',
  'chat.suggestionIdea': 'Character idea',
  'chat.unknownError': 'Unknown error',
  'chat.apiError': 'API error',
  'chat.loadingMentor': 'Loading mentor…',
  'chat.skipNotImage': 'Skipping file: not an image.',
  'chat.skipTooLarge': 'Skipping file: over 20 MB.',
  'chat.workType.label': 'Work type',
  'chat.workType.finished': 'Finished',
  'chat.workType.wip': 'WIP',
  'chat.workType.exercise': 'Exercise',
  'chat.workType.hint': 'Skill bars update only for finished work.',

  // ---- Chat: message actions ----
  'chat.deleteMessage': 'Delete message',
  'chat.confirmDeleteMessage': 'Delete this message? This cannot be undone.',
  'chat.messageDeleted': 'Message deleted',
  'chat.messageDeletedForEveryone': 'Message deleted by the sender',
  'chat.deleteMessageError': 'Could not delete the message.',

  // ---- Chat: conversations ----
  'chat.deleteChat': 'Delete chat',
  'chat.confirmDeleteChat':
    'Delete this chat? Messages will disappear from your view. This cannot be undone.',
  'chat.chatDeleted': 'Chat deleted',
  'chat.deleteChatError': 'Could not delete the chat.',

  // ---- Chat: emoji & camera ----
  'chat.emoji': 'Emoji',
  'chat.takePhoto': 'Take a photo',
  'chat.capture': 'Capture',
  'chat.retake': 'Retake',
  'chat.usePhoto': 'Use photo',
  'chat.cameraError': 'Could not start the camera.',
  'chat.cameraNotSupported': 'Camera is not available in this browser.',

  // ---- Chat: groups ----
  'chat.group.new': 'New group',
  'chat.group.name': 'Group name',
  'chat.group.namePlaceholder': 'e.g. Sketch crew',
  'chat.group.members': 'Members',
  'chat.group.selectedCount': '{n}/{max} selected',
  'chat.group.maxMembers': 'A group can have at most {max} members.',
  'chat.group.create': 'Create group',
  'chat.group.creating': 'Creating…',
  'chat.group.created': 'Group created',
  'chat.group.createError': 'Could not create the group.',
  'chat.group.leave': 'Leave group',
  'chat.group.leaveConfirm':
    'Leave this group? You will stop receiving its messages.',
  'chat.group.left': 'You left the group',
  'chat.group.memberCount': '{n} members',
  'chat.group.inviteSent': 'Invitation sent',
  'chat.group.edit': 'Edit group',
  'chat.group.editTitle': 'Edit group',
  'chat.group.changePhoto': 'Change photo',
  'chat.group.capacity': '{n}/{max}',
  'chat.group.founder': 'Founder',
  'chat.group.addMember': 'Add',
  'chat.group.addMemberPlaceholder': 'Pick a friend…',
  'chat.group.addMemberEmpty': 'Everyone is already in the group.',
  'chat.group.addMemberSuccess': 'Member added',
  'chat.group.addMemberError': 'Could not add the member.',
  'chat.group.removeMember': 'Remove from group',
  'chat.group.removeMemberConfirm': 'Remove {name} from the group?',
  'chat.group.removeMemberError': 'Could not remove the member.',
  'chat.group.delete': 'Delete group',
  'chat.group.deleteConfirm':
    'Delete the group "{name}"? Members, invitations and messages will be removed. This cannot be undone.',
  'chat.group.deleteError': 'Could not delete the group.',

  // ---- Stats ----
  'stats.module': 'Module · 01',
  'stats.title': 'Skill diagnostics',
  'stats.subtitle':
    'Your starting baseline on a 0–100 scale. Bars are updated only by the AI mentor — automatically after each submitted work photo.',
  'stats.greetingMorning': 'Good morning',
  'stats.greetingAfternoon': 'Hey',
  'stats.greetingEvening': 'Good evening',
  'stats.greetingNight': 'Late atelier',
  'stats.friendsThoughtsTitle': "Friends' thoughts",
  'stats.rank': 'Rank',
  'stats.average': 'Average',
  'stats.streak': 'Day streak',
  'stats.streakActive': 'active day',
  'stats.streakRisk': 'keep the streak',
  'stats.streakBroken': 'streak broken',
  'stats.streakStart': 'start a streak',
  'stats.days': 'days',
  'stats.mentorNote':
    'skill bars are set by the AI mentor · automatically after each work photo',
  'stats.skills': 'Skills',
  'stats.quickActions': 'Quick actions',
  'stats.onDemand': 'mentor · on demand',
  'stats.actionTask': "Today's task",
  'stats.actionWip': 'WIP review',
  'stats.actionIdea': 'Character idea',
  'stats.actionChat': 'Mentor chat',
  'stats.actionAddWork': 'Add work',
  'stats.actionGallery': 'Gallery',
  'stats.actionProfile': 'My profile',
  'stats.lastWork': 'Latest work',
  'stats.radarTitle': 'Skill radar',
  'stats.barsTitle': 'Skill bars',
  'stats.journey': 'Journey',
  'stats.daysSinceStart': 'days since start',
  'stats.worksCount': 'published works',
  'stats.galleryCount': 'in gallery',
  'stats.friendsCount': 'friends',
  'stats.nextRank': 'Next',
  'stats.maxRank': 'Max rank reached',
  'stats.navigate': 'Go to',

  // ---- Stats: focus panel (weakest / strongest skill, "on the easel") ----
  'stats.focusWeakest': 'Weakest skill',
  'stats.focusStrongest': 'Strongest skill',
  'stats.focusBody':
    'The radar shows where the practice lags behind. One small push, chosen by the mentor.',
  'stats.focusCta': 'Ask the mentor',

  // ---- Gallery ----
  'gallery.module': 'Module · 04',
  'gallery.title': 'Art gallery',
  'gallery.subtitle':
    'Photos land here automatically when you send them to the mentor in chat. Each work has a mentor review and 1/10 scores in 6 categories.',
  'gallery.emptyTitle': 'Empty gallery',
  'gallery.emptyDesc':
    'Send your first photo to the mentor in the Chat tab — it will appear here automatically.',
  'gallery.imageError': 'Could not load',
  'gallery.noReview': 'no mentor review',
  'gallery.removeAria': 'Delete {name}',
  'gallery.showMore': 'Show more',

  // ---- Gallery: editorial statistics strip under the header ----
  'gallery.itemsCountOne': '1 work on the wall',
  'gallery.itemsCountMany': '{n} works on the wall',
  'gallery.reviewCount': '{n} with a mentor review',

  // ---- Gallery picker ----
  'galleryPicker.title': 'Pick from gallery',
  'galleryPicker.loading': 'Loading gallery…',
  'galleryPicker.empty':
    'No works in the gallery. Send a photo to the mentor in the Chat tab — it will land here automatically.',
  'galleryPicker.mentorBadge': '✓ mentor',
  'galleryPicker.addCount': 'Add ({n})',

  // ---- Community ----
  'community.module': 'Module · 02',
  'community.title': 'Community',
  'community.subtitle':
    'Community works, their mentor review, hearts and comments. Search for an artist by name or account ID.',
  'community.addWork': 'Add work',
  'community.sortNew': 'New',
  'community.sortHot': 'Hot',
  'community.sortRandom': 'Random',
  'community.searchPlaceholder': 'Artist name or ID (min. 2 characters)…',
  'community.yourId': 'Your ID: {handle}',
  'community.closeSearch': 'Close search',
  'community.searching': 'searching…',
  'community.emptyTitle': 'Empty board',
  'community.emptyDesc': 'Be the first — add your work.',
  'community.dbErrorLabel': 'Database error',

  // ---- Profile ----
  'profile.module': 'Module · 05',
  'profile.title': 'Profile',
  'profile.loading': 'Loading profile…',
  'profile.loadingPosts': 'Loading posts…',
  'profile.loadFailedTitle': 'Could not load the profile',
  'profile.loadFailedHint':
    'You are signed in, but the profile could not be read from the database. The most common cause is that migration 0010_profile_artistic.sql has not been run yet. Open Supabase → SQL Editor, paste the whole file, click Run, then try again.',
  'profile.changeBanner': 'Change banner',
  'profile.changeAvatar': 'Change avatar',
  'profile.editProfile': 'Edit profile',
  'profile.namePlaceholder': 'Your name',
  'profile.bio': 'Bio',
  'profile.bioPlaceholder':
    'Tell us something about your artistic journey, style, inspirations…',
  'profile.noBio': 'No bio. Click Edit profile to add one.',
  'profile.mentorLive': 'mentor · live',
  'profile.yourPosts': 'Your posts',
  'profile.publicationOne': '1 publication',
  'profile.publicationMany': '{n} publications',
  'profile.noPostsTitle': 'Nothing here yet',
  'profile.noPostsDesc':
    'Add work in the Community tab to make it appear here.',
  'profile.noCaption': 'no caption',
  'profile.captionPlaceholder': 'Work description (optional)…',
  'profile.captionNote': 'photo and mentor review stay as they are',
  'profile.editPostAria': 'Edit post caption',
  'profile.deletePostAria': 'Delete post',
  'profile.confirmDeletePost':
    'Delete this post? It will disappear from the community and your profile. This cannot be undone.',
  'profile.postLoadingFailure': 'Could not save the description.',
  'profile.postDeleteFailure': 'Could not delete the post.',
  'profile.saveError': 'Could not save.',
  'profile.notAnImage': 'The selected file is not an image.',
  'profile.fileTooLarge': 'File is too large (max 20 MB before compression).',
  'profile.fileReadError': 'Could not read the file.',
  'profile.invalidImage': 'Invalid image file.',
  'profile.canvasUnsupported': 'Canvas is not supported in this browser.',

  // ---- Drawing profile (mentor onboarding, migration 0021) ----
  'drawingProfile.onboardingEyebrow': 'Mentor · setup',
  'drawingProfile.onboardingTitle': 'How do you draw?',
  'drawingProfile.onboardingDesc':
    'The mentor only knows what you tell it here. Pick your mediums, subjects and style — reviews will match your practice instead of a generic default.',
  'drawingProfile.step': 'Step {n} of {total}',
  'drawingProfile.stepMedia': 'What do you draw with?',
  'drawingProfile.stepMediaHint': 'Pick everything that applies.',
  'drawingProfile.stepSubjects': 'What do you draw?',
  'drawingProfile.stepSubjectsHint': 'Pick everything that applies.',
  'drawingProfile.stepStyle': 'What is your style?',
  'drawingProfile.stepStyleHint':
    'Pick the closest one — you can change it anytime in Settings.',
  'drawingProfile.stepExperience': 'How experienced are you?',
  'drawingProfile.stepExperienceHint':
    'This sets how detailed the mentor feedback should be.',
  'drawingProfile.stepGoals': 'What do you want to work on?',
  'drawingProfile.stepGoalsHint': 'Pick up to {max}.',
  'drawingProfile.next': 'Next',
  'drawingProfile.back': 'Back',
  'drawingProfile.finish': 'Start the session',
  'drawingProfile.skip': 'Skip for now',
  'drawingProfile.save': 'Save drawing profile',
  'drawingProfile.saving': 'Saving…',
  'drawingProfile.saved': 'Drawing profile saved',
  'drawingProfile.saveError': 'Could not save the drawing profile.',
  'drawingProfile.required': 'Pick at least one option.',
  'drawingProfile.tooMany': 'You can pick at most {max}.',
  'drawingProfile.styleNotesLabel': 'Anything else about your style? (optional)',
  'drawingProfile.styleNotesPlaceholder':
    'e.g. dark fantasy ink linework with flat colors…',
  'drawingProfile.settingsTitle': 'Drawing profile',
  'drawingProfile.settingsDesc':
    'What the mentor knows about your practice. Change it whenever your focus shifts.',
  'drawingProfile.settingsEdit': 'Edit drawing profile',
  'drawingProfile.settingsEmpty':
    'Not set yet — the mentor has no information about your style.',
  'drawingProfile.summaryMedia': 'Mediums',
  'drawingProfile.summarySubjects': 'Subjects',
  'drawingProfile.summaryStyle': 'Style',
  'drawingProfile.summaryExperience': 'Experience',
  'drawingProfile.summaryGoals': 'Goals',
  'drawingProfile.none': 'not set',
  'drawingProfile.mentorHint': 'The mentor adapts every review to this profile.',

  'drawingProfile.media.graphite': 'Graphite pencil',
  'drawingProfile.media.charcoal': 'Charcoal',
  'drawingProfile.media.colorPencils': 'Colored pencils',
  'drawingProfile.media.markers': 'Markers',
  'drawingProfile.media.inkPen': 'Ink & pen',
  'drawingProfile.media.digital': 'Digital',
  'drawingProfile.media.watercolor': 'Watercolor',
  'drawingProfile.media.gouache': 'Gouache',
  'drawingProfile.media.acrylic': 'Acrylic',
  'drawingProfile.media.oil': 'Oil paint',
  'drawingProfile.media.softPastel': 'Soft pastel',
  'drawingProfile.media.oilPastel': 'Oil pastel',
  'drawingProfile.media.airbrush': 'Airbrush',
  'drawingProfile.media.crayon': 'Wax crayon',
  'drawingProfile.media.mixedMedia': 'Mixed media',
  'drawingProfile.media.pixelArt': 'Pixel art',
  'drawingProfile.media.threeD': '3D / sculpting',
  'drawingProfile.media.collage': 'Collage',

  'drawingProfile.subjects.characters': 'Characters',
  'drawingProfile.subjects.portraits': 'Portraits',
  'drawingProfile.subjects.fullBody': 'Full body',
  'drawingProfile.subjects.expressions': 'Expressions',
  'drawingProfile.subjects.clothing': 'Clothing & costume',
  'drawingProfile.subjects.animals': 'Animals',
  'drawingProfile.subjects.creatures': 'Creatures & monsters',
  'drawingProfile.subjects.environments': 'Environments & backgrounds',
  'drawingProfile.subjects.props': 'Props',
  'drawingProfile.subjects.mechs': 'Mechs & hardware',
  'drawingProfile.subjects.vehicles': 'Vehicles',
  'drawingProfile.subjects.comics': 'Comics',
  'drawingProfile.subjects.storyboards': 'Storyboards',
  'drawingProfile.subjects.conceptArt': 'Concept art',
  'drawingProfile.subjects.stillLife': 'Still life',
  'drawingProfile.subjects.fanart': 'Fan art',

  'drawingProfile.style.anime': 'Anime',
  'drawingProfile.style.manga': 'Manga',
  'drawingProfile.style.chibi': 'Chibi',
  'drawingProfile.style.webtoon': 'Webtoon',
  'drawingProfile.style.semiRealism': 'Semi-realism',
  'drawingProfile.style.realism': 'Realism',
  'drawingProfile.style.cartoon': 'Cartoon',
  'drawingProfile.style.comicBook': 'Comic book',
  'drawingProfile.style.graphicNovel': 'Graphic novel',
  'drawingProfile.style.painterly': 'Painterly',
  'drawingProfile.style.conceptArtStyle': 'Concept art',
  'drawingProfile.style.stylized3d': 'Stylized 3D',
  'drawingProfile.style.flatVector': 'Flat vector',
  'drawingProfile.style.pixelStyle': 'Pixel art style',
  'drawingProfile.style.inkSketch': 'Ink sketch',
  'drawingProfile.style.other': 'Something else',

  'drawingProfile.experience.beginner': 'Just starting out',
  'drawingProfile.experience.intermediate': 'I know the basics',
  'drawingProfile.experience.advanced': 'Advanced',
  'drawingProfile.experience.professional': 'Professional',

  'drawingProfile.goals.fundamentals': 'Drawing fundamentals',
  'drawingProfile.goals.anatomy': 'Anatomy',
  'drawingProfile.goals.color': 'Color',
  'drawingProfile.goals.composition': 'Composition',
  'drawingProfile.goals.speed': 'Speed',
  'drawingProfile.goals.personalStyle': 'Personal style',
  'drawingProfile.goals.comics': 'Comics & narrative',
  'drawingProfile.goals.portfolio': 'Portfolio',

  // ---- Artist card ----
  'artistCard.title': 'Artist card',
  'artistCard.subtitle':
    'Your practice as a trading card. Rank, skill radar and a class built from your three strongest skills.',
  'artistCard.cardLabel': 'Atelier OS · artist card',
  'artistCard.rank': 'Rank',
  'artistCard.class': 'Class',
  'artistCard.average': 'Average',
  'artistCard.skills': 'Skills',
  'artistCard.streak': 'Streak',
  'artistCard.works': 'Works',
  'artistCard.friends': 'Friends',
  'artistCard.days': 'Days',
  'artistCard.unknownRank': 'Unranked',
  'artistCard.unknownClass': 'Wandering Apprentice',
  'artistCard.emptySkills':
    'No skill data yet. Send a work photo to the mentor — the radar fills in automatically.',
  'artistCard.classSkills': 'Built on {a}, {b} and {c}',
  'artistCard.loading': 'Loading your card…',
  'artistCard.loadError': 'Could not load your card data.',
  'artistCard.share': 'Share card',
  'artistCard.copyText': 'Copy as text',
  'artistCard.copyLink': 'Copy link',
  'artistCard.download': 'Download PNG',
  'artistCard.downloading': 'Rendering PNG…',
  'artistCard.copied': 'Copied ✓',
  'artistCard.copyError': 'Could not copy.',
  'artistCard.downloadError': 'Could not generate the PNG.',
  'artistCard.shareText':
    '{name} — {rank} · {class} · average {average}/100 · Atelier OS',
  'artistCard.streakValue': '{n} days',
  'artistCard.daysValue': '{n} days',

  'artistCard.palette.label': 'Card color',
  'artistCard.palette.atelier': 'Atelier',
  'artistCard.palette.midnight': 'Midnight',
  'artistCard.palette.sakura': 'Sakura',
  'artistCard.palette.forest': 'Forest',
  'artistCard.palette.violet': 'Violet',

  'artistCard.class.anatomy-pose-line': 'Anatomist',
  'artistCard.class.anatomy-pose-light': 'Gesture Master',
  'artistCard.class.anatomy-pose-color': 'Motion Painter',
  'artistCard.class.anatomy-pose-detail': 'Character Designer',
  'artistCard.class.anatomy-line-light': 'Engraver',
  'artistCard.class.anatomy-line-color': 'Body Calligrapher',
  'artistCard.class.anatomy-line-detail': 'Illustrator',
  'artistCard.class.anatomy-light-color': 'Chromaturge',
  'artistCard.class.anatomy-light-detail': 'Sculptor',
  'artistCard.class.anatomy-color-detail': 'Portraitist',
  'artistCard.class.pose-line-light': 'Nocturnist',
  'artistCard.class.pose-line-color': 'Muralist',
  'artistCard.class.pose-line-detail': 'Cartographer',
  'artistCard.class.pose-light-color': 'Impressionist',
  'artistCard.class.pose-light-detail': 'Jeweler',
  'artistCard.class.pose-color-detail': 'Artificer',
  'artistCard.class.line-light-color': 'Glasswright',
  'artistCard.class.line-light-detail': 'Etcher',
  'artistCard.class.line-color-detail': 'Miniaturist',
  'artistCard.class.light-color-detail': 'Color Alchemist',

  // ---- Auth ----
  'auth.login': 'Sign in',
  'auth.register': 'Sign up',
  'auth.email': 'Email',
  'auth.password': 'Password',
  'auth.signOut': 'Sign out',
  'auth.loginTitle': 'Sign in',
  'auth.loginSubtitle': 'Back to your atelier.',
  'auth.registerTitle': 'Create account',
  'auth.registerSubtitle': 'Start with a blank page.',
  'auth.googleSignIn': 'Sign in with Google',
  'auth.googleSignUp': 'Sign up with Google',
  'auth.signingIn': 'Signing in…',
  'auth.creatingAccount': 'Creating account…',
  'auth.passwordRepeat': 'Confirm password',
  'auth.passwordMin': 'min. 8 characters',
  'auth.passwordMismatch': 'Passwords do not match.',
  'auth.passwordTooShort': 'Password must be at least 8 characters.',
  'auth.noAccount': "Don't have an account?",
  'auth.haveAccount': 'Already have an account?',
  'auth.geminiKeyLabel': 'Gemini API key (optional)',
  'auth.geminiKeyPlaceholder':
    'AIza… (you can add it later in Settings)',
  'auth.keyHelpToggleShow': 'how to get one?',
  'auth.keyHelpToggleHide': 'hide',
  'auth.geminiKeyHelpTitle': 'How to get a Gemini API key:',
  'auth.geminiKeyHelpStep1Prefix': 'Go to',
  'auth.geminiKeyHelpStep2': 'Sign in with your Google account.',
  'auth.geminiKeyHelpStep3': 'Click Create API key.',
  'auth.geminiKeyHelpStep4': 'Copy the key (usually starts with AIza).',
  'auth.geminiKeyHelpStep5': 'Paste it here or later in Settings.',
  'auth.geminiKeyHelpNote':
    "The key is encrypted server-side — it never reaches another device's browser.",
  'auth.geminiKeyNotice':
    'Encrypted server-side and used only by the AI mentor. You can remove it at any time in Settings. You are responsible for your own usage limits and costs at the provider.',
  'auth.emailConfirmSent':
    'Account created. Check your inbox and click the confirmation link.',
  'auth.registerFailed': 'Could not create the account. Please try again.',
  'auth.registerInvalidInput':
    'Invalid email or password (min. 8 characters).',
  'auth.emailInvalid': 'Invalid email address.',
  'auth.emailAlreadyExists':
    'An account with this email already exists. Sign in or reset your password.',
  'auth.emailSendFailed':
    'Could not send the email. Try again in a few minutes.',
  'auth.serviceUnavailable':
    'Service is temporarily unavailable. Try again later.',
  'auth.resend': 'Resend the confirmation email',
  'auth.resending': 'Sending…',
  'auth.resendSent':
    'If this address still needs confirming, a new link is on its way.',
  'auth.rateLimited': 'Too many attempts. Wait a few minutes and try again.',
  'auth.forgotPassword': 'Forgot your password?',
  'auth.forgotTitle': 'Reset your password',
  'auth.forgotSubtitle': 'We will email you a link to set a new password.',
  'auth.forgotSubmit': 'Send the link',
  'auth.forgotSending': 'Sending…',
  'auth.forgotSent':
    'If that address has an account, the reset link is on its way.',
  'auth.forgotInvalidEmail': 'Invalid email address.',
  'auth.forgotUnavailable':
    'Password reset is temporarily unavailable. Try again later.',
  'auth.forgotSendFailed':
    'Could not send the email. Try again in a few minutes.',
  'auth.resetTitle': 'Set a new password',
  'auth.resetSubtitle': 'Choose a new password for your account.',
  'auth.resetVerifying': 'Checking the link…',
  'auth.resetInvalid': 'This link is invalid or has expired. Request a new one.',
  'auth.resetSubmit': 'Save the new password',
  'auth.resetSaving': 'Saving…',
  'auth.resetDone': 'Password changed. You can sign in now.',
  'auth.resetFailed': 'Could not change the password. Try again.',
  'auth.backToLogin': 'Back to sign in',
  'auth.errorAuth': 'Could not sign in. Try again.',
  'auth.acceptTermsBefore': 'I have read and accept the',
  'auth.termsLink': 'Terms of Service',
  'auth.privacyLink': 'Privacy Policy',
  'auth.and': 'and',
  'auth.mustAcceptTerms':
    'Please accept the Terms of Service and Privacy Policy to create an account.',
  'authGate.loading': 'Loading…',

  // ---- Day system animations ----
  'anim.activation': 'day system · start',
  'anim.deactivation': 'day system · end',

  // ---- Review card ----
  'reviewCard.title': 'Mentor review · score',

  // ---- Post page ----
  'post.module': 'Post · comments',
  'post.author': 'Author:',
  'post.loading': 'Loading post…',
  'post.notFound': 'Post not found — it may have been deleted.',

  // ---- Post card ----
  'postCard.mentorReview': 'Mentor review · score',
  'postCard.noMentorReview': 'no mentor review',
  'postCard.loadingComments': 'Loading comments…',
  'postCard.noComments': 'No comments. Write the first one.',
  'postCard.commentPlaceholder': 'Write a comment…',
  'postCard.addCommentAria': 'Add comment',
  'postCard.likeAria': 'Like this work',
  'postCard.unlikeAria': 'Remove like',
  'postCard.menuAria': 'Post options',
  'postCard.copyLink': 'Copy link',
  'postCard.copied': 'Link copied',
  'postCard.openPost': 'Open post',
  'postCard.deletePost': 'Delete post',
  'postCard.confirmDelete': 'Delete this post? This cannot be undone.',
  'postCard.showReview': 'Show mentor review',
  'postCard.hideReview': 'Hide mentor review',
  'postCard.viewComments': 'View comments ({n})',
  'postCard.likesOne': '1 like',
  'postCard.likesFew': '{n} likes',
  'postCard.likesMany': '{n} likes',
  'postCard.commentsAria': 'Comments',
  'postCard.shareAria': 'Share',

  // ---- New post page ----
  'communityNew.title': 'New work',
  'communityNew.pickFromGallery': 'Pick a photo from the gallery',
  'communityNew.pickHint':
    'Photos land in the gallery automatically when you send them to the mentor in chat.',
  'communityNew.removePhoto': 'Remove photo',
  'communityNew.captionLabel': 'Description (optional)',
  'communityNew.captionPlaceholder':
    'What is this work? What were you practicing?',
  'communityNew.whatOthersSee': 'What will others see?',
  'communityNew.fromGallery': 'from the gallery',
  'communityNew.withReview': 'Photo + mentor header + 6 scores 1/10.',
  'communityNew.withoutReview':
    'Photo without a mentor review. Send it to chat first to attach a score.',
  'communityNew.needImage': 'Pick a photo from the gallery.',
  'communityNew.publish': 'Publish',
  'communityNew.publishing': 'Publishing…',

  // ---- Public profile ----
  'publicProfile.artistProfile': 'Artist profile',
  'publicProfile.loading': 'Loading profile…',
  'publicProfile.notFound': 'Profile not found.',
  'publicProfile.editMyProfile': 'Edit my profile',
  'publicProfile.message': 'Send a message',
  'publicProfile.inviteFriends': 'Invite to friends',
  'publicProfile.invitationSent': 'Invitation sent',
  'publicProfile.acceptInvite': 'Accept invitation',
  'publicProfile.decline': 'Decline',
  'publicProfile.removeFriend': 'Remove friend',
  'publicProfile.confirmRemoveFriend':
    'Remove this artist from your friends?',
  'publicProfile.friendRemoved': 'Removed from friends',
  'publicProfile.actionError': 'Could not perform the action. Try again.',
  'publicProfile.noBio': 'No bio.',
  'publicProfile.works': 'Works',
  'publicProfile.noWorks': 'This artist has not added any work yet.',
  'publicProfile.postOne': '1 post',
  'publicProfile.postMany': '{n} posts',

  // ---- Skills (id-driven from SkillKey) ----
  'skill.anatomy': 'Anatomy & proportions',
  'skill.pose': 'Pose, movement & gesture',
  'skill.line': 'Line & cleanup',
  'skill.color': 'Color & mood',
  'skill.light': 'Light & shading',
  'skill.detail': 'Detail, clothing & style',

  // ---- Ranks (id-driven; see rankNameKey in src/lib/i18n/index.ts) ----
  'rank.void.name': 'Void',
  'rank.void.description': 'first steps, a blank page',
  'rank.adept.name': 'Adept',
  'rank.adept.description': 'sprouting fundamentals',
  'rank.apprentice.name': 'Apprentice',
  'rank.apprentice.description': 'the line is stabilizing',
  'rank.craftsman.name': 'Craftsman',
  'rank.craftsman.description': 'conscious fundamentals',
  'rank.artist.name': 'Artist',
  'rank.artist.description': 'controlled work',
  'rank.master.name': 'Master',
  'rank.master.description': 'refined detail',
  'rank.virtuoso.name': 'Virtuoso',
  'rank.virtuoso.description': 'professional level',
  'rank.legend.name': 'Legend',
  'rank.legend.description': 'mastery of style',

  // ---- Themes (id-driven; see themeNameKey in src/lib/i18n/index.ts) ----
  'theme.atelier.name': 'Atelier',
  'theme.atelier.description': 'ochre and terracotta on warm paper',
  'theme.midnight.name': 'Midnight Ink',
  'theme.midnight.description': 'steel blue and night violet',
  'theme.sakura.name': 'Sakura',
  'theme.sakura.description': 'powder pink and jasmine',
  'theme.forest.name': 'Forest',
  'theme.forest.description': 'moss and bright lime',
  'theme.palette.name': 'Palette',
  'theme.palette.description': 'amber and electric violet',
  'theme.verdigris.name': 'Verdigris',
  'theme.verdigris.description': 'copper patina and rust',
  'theme.inkwash.name': 'Ink Wash',
  'theme.inkwash.description': 'sumi ink on rice paper',
  'theme.oxblood.name': 'Oxblood',
  'theme.oxblood.description': 'wine and old slate',
  'theme.custom.name': 'Custom',
  'theme.custom.description': 'your own palette',

  // ---- Social hub ----
  'social.notifications': 'Notifications',
  'social.notificationsTitle': 'History',
  'social.noNotifications':
    'No notifications. Likes, comments, and invitations will show up here.',
  'social.openPost': 'Open post',
  'social.accept': 'Accept',
  'social.decline': 'Decline',
  'social.openChat': 'Open conversation',
  'social.messages': 'Messages',
  'social.conversations': 'Conversations',
  'social.conversation': 'conversation',
  'social.noConversations':
    "You have no conversations yet. Visit an artist's profile from the Community and send a friend request — once accepted, you can chat.",
  'social.loadingThread': 'Loading…',
  'social.emptyThread': 'No messages — write the first one.',
  'social.placeholder': 'Write a message…',
  'social.attachImage': 'Attach a photo',
  'social.removeImage': 'Remove photo',
  'social.photoPreview': 'Photo',
  'social.imageTooLarge': 'Photo is too large (max 20 MB).',
  'social.notImage': 'The selected file is not an image.',
  'social.sendImageError': 'Could not send the photo.',
  'social.sendMessageError': 'Could not send the message.',
  'social.likeMessage': 'Like message',
  'social.unlikeMessage': 'Remove like',
  'social.notifLike': '{who} liked your work.',
  'social.notifComment': '{who} commented: "{preview}"',
  'social.notifCommentNoPreview': '{who} commented on your work.',
  'social.notifFriendRequest': '{who} invites you to connect.',
  'social.notifFriendAccept': '{who} accepted your invitation.',
  'social.notifMessage': '{who}: {preview}',
  'social.notifMessageNoPreview': '{who} sent a message.',
  'social.notifGroupInvite': '{who} invites you to the group "{group}".',
  'social.notifDefault': 'New notification.',
  'social.acceptGroupInvite': 'Join group',
  'social.declineGroupInvite': 'Decline',
  'social.groupInviteAccepted': 'Joined the group',
  'social.groupInviteDeclined': 'Invitation declined',
  'social.groupInviteActionError': 'Could not perform the action.',

  // ---- Thoughts ("myśli", 24h like Messenger/Instagram notes) ----
  'thoughts.sectionTitle': 'Your thought',
  'thoughts.profileTitle': 'Thought',
  'thoughts.composerPlaceholder': 'Share a thought (24h)…',
  'thoughts.publish': 'Publish',
  'thoughts.publishing': 'Publishing…',
  'thoughts.delete': 'Delete thought',
  'thoughts.remaining': '{time} left',
  'thoughts.expired': 'expired',
  'thoughts.hint':
    'Your friends see it in the Friends panel and on your profile. It disappears after 24 hours.',
  'thoughts.publishError': 'Could not publish the thought.',
  'thoughts.deleteError': 'Could not delete the thought.',

  // ---- Friends rail ----
  'friendsRail.title': 'Friends',
  'friendsRail.open': 'Open friends panel',
  'friendsRail.close': 'Close friends panel',
  'friendsRail.empty':
    'No friends yet. Send invitations from the Community tab.',
  'friendsRail.loading': 'Loading friends…',
  'friendsRail.messageAria': 'Message {name}',
  'friendsRail.profileAria': 'Open {name} profile',
  'friendsRail.thoughtNone': 'no thought today',
  'friendsRail.refresh': 'Refresh friends',

  // ---- Studio rail (left panel on desktop, drawer on mobile) ----
  'studioRail.title': 'Studio',
  'studioRail.open': 'Open the studio panel',
  'studioRail.close': 'Close the studio panel',
  'studioRail.modulesTitle': 'Modules',
  'studioRail.timerTitle': 'Drawing session',
  'studioRail.timerHint': '25 minutes, no phone.',
  'studioRail.timerStart': 'Start',
  'studioRail.timerPause': 'Pause',
  'studioRail.timerResume': 'Resume',
  'studioRail.timerReset': 'Reset',
  'studioRail.timerDone': 'Session done — take a break.',

  // ---- Admin / moderation ----
  'admin.title': 'Administration',
  'admin.subtitle':
    'Moderation panel — ban accounts, remove posts, and review history.',
  'admin.module': 'Module · 07',
  'admin.openAdminPanel': 'Admin panel',
  'admin.accessDenied': 'Access denied',
  'admin.accessDeniedDesc':
    'This section is only available to administrators.',
  'admin.backToApp': 'Back to the app',
  'admin.refresh': 'Refresh',
  'admin.loading': 'Loading panel…',
  'admin.statsBanned': 'Banned accounts',
  'admin.statsAdmins': 'Administrators',
  'admin.statsPosts': 'Published posts',
  'admin.searchPlaceholder': 'Name (min. 2 characters)…',
  'admin.searching': 'searching…',
  'admin.noResults': 'No results.',
  'admin.bannedList': 'Banned accounts',
  'admin.noBanned': 'No banned accounts.',
  'admin.ban': 'Ban',
  'admin.unban': 'Unban',
  'admin.banReason': 'Reason (optional)',
  'admin.banReasonPlaceholder': 'e.g. spam / abusive content',
  'admin.banConfirm':
    'Ban {name}? The account will not be able to post or comment.',
  'admin.unbanConfirm': 'Unban {name}?',
  'admin.banSuccess': 'Account banned',
  'admin.unbanSuccess': 'Account unbanned',
  'admin.actionError': 'Could not perform the action.',
  'admin.deletePost': 'Delete post',
  'admin.deletePostHint':
    'Administrator action — deletes the post permanently.',
  'admin.deletePostConfirm': 'Delete this post permanently?',
  'admin.deleteUserPosts': 'Delete all posts by this user',
  'admin.deleteUserPostsConfirm':
    'Delete ALL posts by {name}? This cannot be undone.',
  'admin.deleteUserPostsSuccess': 'All posts deleted',
  'admin.targetIsAdmin': 'This account is an administrator.',
  'admin.targetIsBanned': 'This account is banned.',
  'admin.moderationPanel': 'Moderation panel',

  // ---- Badges ----
  'badge.admin': 'Admin',
  'badge.banned': 'Banned',

  // ---- Legal (RODO / Regulamin) ----
  'legal.privacyTitle': 'Privacy Policy',
  'legal.termsTitle': 'Terms of Service',
  'legal.backToApp': 'Back to the app',
};

export type Dictionary = { [K in keyof typeof en]: string };
export type TranslationKey = keyof Dictionary;

export const enDictionary: Dictionary = en;
