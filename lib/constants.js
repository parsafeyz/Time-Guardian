const CONSTANTS = {
  STORAGE_KEYS: {
    PASSWORD_HASH: 'passwordHash',
    PASSWORD_SALT: 'passwordSalt',
    IS_PASSWORD_SET: 'isPasswordSet',
    BLOCKED_URLS: 'blockedUrls',
    BLOCKED_CATEGORIES: 'blockedCategories',
    WHITELIST_MODE: 'whitelistMode',
    WHITELIST_URLS: 'whitelistUrls',
    QUOTAS: 'quotas',
    DAILY_QUOTA_RESET: 'dailyQuotaReset',
    SCREEN_TIME: 'screenTime',
    FORCE_MAJEURE: 'forceMajeure',
    UNBLOCK_STATE: 'unblockState',
    UNBLOCK_TEMPORARY: 'unblockTemporary'
  },

  CATEGORIES: {
    social_media: [
      'facebook.com',
      'twitter.com',
      'x.com',
      'instagram.com',
      'tiktok.com',
      'snapchat.com',
      'linkedin.com',
      'reddit.com',
      'pinterest.com',
      'tumblr.com'
    ]
  },

  DEFAULTS: {
    BLOCKED_CATEGORIES: ['social_media'],
    WHITELIST_MODE: false,
    WHITELIST_URLS: [],
    QUOTAS: {},
    FORCE_MAJEURE_MAX_DAILY: 2,
    FORCE_MAJEURE_DURATION_MS: 5 * 60 * 1000,
    UNBLOCK_DELAY_MS: 60 * 1000,
    UNBLOCK_TEMPORARY_MS: 15 * 60 * 1000,
    DETERRENT_MIN_LENGTH: 50,
    MAX_DETERRENT_ERRORS: 3,
    TRACKING_INTERVAL_MS: 30 * 1000
  },

  DETERRENT_SENTENCES: [
    "I understand that bypassing this block undermines my productivity goals and I accept full responsibility for this decision.",
    "I accept the consequences of this action and acknowledge that it may negatively impact my focus and daily objectives.",
    "I recognize that this temporary access undermines the discipline I am trying to build and commit to not repeating this.",
    "I am making a conscious choice to override my own restrictions and accept that this weakens my commitment to my goals.",
    "I understand that every minute spent on this site during blocked time is a minute stolen from my important work.",
    "I acknowledge that I am choosing short-term gratification over long-term success and accept the trade-off willingly.",
    "I accept that this action demonstrates a failure of self-discipline and commit to reflecting on why I made this choice.",
    "I understand that this bypass is temporary and that my restrictions will be enforced again as soon as the time expires.",
    "I recognize that true productivity requires respecting the boundaries I set for myself, even when it is difficult.",
    "I accept full responsibility for this decision and understand that it may have consequences on my personal growth.",
    "I acknowledge that I am weakening my own defense system by using this bypass and commit to not doing so again.",
    "I understand that this action represents a momentary weakness and I will use it as motivation to strengthen my resolve.",
    "I accept that I am choosing to undermine my own productivity goals and take full ownership of this decision.",
    "I recognize that the temporary relief of accessing this site is not worth the long-term cost to my progress.",
    "I understand that this bypass exists for genuine emergencies only and I am certifying that my situation qualifies."
  ],

  MESSAGES: {
    GET_STATUS: 'GET_STATUS',
    UNBLOCK_REQUEST: 'UNBLOCK_REQUEST',
    UNBLOCK_VERIFY: 'UNBLOCK_VERIFY',
    UPDATE_RULES: 'UPDATE_RULES',
    FORCE_MAJEURE: 'FORCE_MAJEURE',
    SET_PASSWORD: 'SET_PASSWORD',
    GET_DETERRENT: 'GET_DETERRENT',
    BLOCKED_SITE: 'BLOCKED_SITE'
  }
};

if (typeof window !== 'undefined') {
  window.CONSTANTS = CONSTANTS;
}
