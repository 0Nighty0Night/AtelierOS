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

  // ---- Navigation ----
  'nav.stats': 'Stats',
  'nav.community': 'Community',
  'nav.chat': 'Chat',
  'nav.gallery': 'Gallery',
  'nav.profile': 'Profile',
  'nav.settings': 'Settings',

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
