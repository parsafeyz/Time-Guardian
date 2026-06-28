const StorageUtils = {
  async get(keys) {
    return new Promise((resolve) => {
      chrome.storage.local.get(keys, (result) => {
        resolve(result);
      });
    });
  },

  async set(data) {
    return new Promise((resolve) => {
      chrome.storage.local.set(data, resolve);
    });
  },

  async remove(keys) {
    return new Promise((resolve) => {
      chrome.storage.local.remove(keys, resolve);
    });
  },

  async getPasswordState() {
    const data = await this.get([
      CONSTANTS.STORAGE_KEYS.PASSWORD_HASH,
      CONSTANTS.STORAGE_KEYS.PASSWORD_SALT,
      CONSTANTS.STORAGE_KEYS.IS_PASSWORD_SET
    ]);
    return {
      hash: data[CONSTANTS.STORAGE_KEYS.PASSWORD_HASH] || null,
      salt: data[CONSTANTS.STORAGE_KEYS.PASSWORD_SALT] || null,
      isSet: data[CONSTANTS.STORAGE_KEYS.IS_PASSWORD_SET] || false
    };
  },

  async setPassword(password) {
    const salt = CryptoUtils.generateSalt();
    const hash = await CryptoUtils.hashPassword(password, salt);
    await this.set({
      [CONSTANTS.STORAGE_KEYS.PASSWORD_HASH]: hash,
      [CONSTANTS.STORAGE_KEYS.PASSWORD_SALT]: salt,
      [CONSTANTS.STORAGE_KEYS.IS_PASSWORD_SET]: true
    });
    return { hash, salt };
  },

  async getBlockingState() {
    const data = await this.get([
      CONSTANTS.STORAGE_KEYS.BLOCKED_URLS,
      CONSTANTS.STORAGE_KEYS.BLOCKED_CATEGORIES,
      CONSTANTS.STORAGE_KEYS.WHITELIST_MODE,
      CONSTANTS.STORAGE_KEYS.WHITELIST_URLS
    ]);
    return {
      blockedUrls: data[CONSTANTS.STORAGE_KEYS.BLOCKED_URLS] || [],
      blockedCategories: data[CONSTANTS.STORAGE_KEYS.BLOCKED_CATEGORIES] || CONSTANTS.DEFAULTS.BLOCKED_CATEGORIES,
      whitelistMode: data[CONSTANTS.STORAGE_KEYS.WHITELIST_MODE] || CONSTANTS.DEFAULTS.WHITELIST_MODE,
      whitelistUrls: data[CONSTANTS.STORAGE_KEYS.WHITELIST_URLS] || CONSTANTS.DEFAULTS.WHITELIST_URLS
    };
  },

  async setBlockingState(state) {
    const update = {};
    if (state.blockedUrls !== undefined) update[CONSTANTS.STORAGE_KEYS.BLOCKED_URLS] = state.blockedUrls;
    if (state.blockedCategories !== undefined) update[CONSTANTS.STORAGE_KEYS.BLOCKED_CATEGORIES] = state.blockedCategories;
    if (state.whitelistMode !== undefined) update[CONSTANTS.STORAGE_KEYS.WHITELIST_MODE] = state.whitelistMode;
    if (state.whitelistUrls !== undefined) update[CONSTANTS.STORAGE_KEYS.WHITELIST_URLS] = state.whitelistUrls;
    await this.set(update);
  },

  async getQuotas() {
    const data = await this.get([CONSTANTS.STORAGE_KEYS.QUOTAS]);
    return data[CONSTANTS.STORAGE_KEYS.QUOTAS] || {};
  },

  async setQuotas(quotas) {
    await this.set({ [CONSTANTS.STORAGE_KEYS.QUOTAS]: quotas });
  },

  async getScreenTime() {
    const data = await this.get([CONSTANTS.STORAGE_KEYS.SCREEN_TIME]);
    return data[CONSTANTS.STORAGE_KEYS.SCREEN_TIME] || {};
  },

  async updateScreenTime(site, seconds) {
    const today = new Date().toISOString().split('T')[0];
    const screenTime = await this.getScreenTime();

    if (!screenTime[today]) {
      screenTime[today] = { total: 0, bySite: {} };
    }
    if (!screenTime[today].bySite[site]) {
      screenTime[today].bySite[site] = 0;
    }

    screenTime[today].total += seconds;
    screenTime[today].bySite[site] += seconds;

    await this.set({ [CONSTANTS.STORAGE_KEYS.SCREEN_TIME]: screenTime });
    return screenTime[today];
  },

  async getForceMajeureState() {
    const data = await this.get([CONSTANTS.STORAGE_KEYS.FORCE_MAJEURE]);
    const fm = data[CONSTANTS.STORAGE_KEYS.FORCE_MAJEURE] || {
      active: false,
      activatedAt: null,
      expiresAt: null,
      usageCount: 0,
      lastUsedDate: null
    };

    const today = new Date().toISOString().split('T')[0];
    if (fm.lastUsedDate !== today) {
      fm.usageCount = 0;
      fm.lastUsedDate = today;
    }

    return fm;
  },

  async setForceMajeureState(state) {
    await this.set({ [CONSTANTS.STORAGE_KEYS.FORCE_MAJEURE]: state });
  },

  async getBlockedAttempts() {
    const today = new Date().toISOString().split('T')[0];
    const data = await this.get(['blockedAttempts']);
    const all = data.blockedAttempts || {};
    return {
      today: all[today] || 0,
      total: Object.values(all).reduce((sum, v) => sum + v, 0),
      byDay: all
    };
  },

  async incrementBlockedAttempts() {
    const today = new Date().toISOString().split('T')[0];
    const data = await this.get(['blockedAttempts']);
    const all = data.blockedAttempts || {};
    all[today] = (all[today] || 0) + 1;
    await this.set({ blockedAttempts: all });
    return all[today];
  },

  async getBlockedDomains() {
    const data = await this.get(['blockedDomains']);
    return data.blockedDomains || {};
  },

  async incrementBlockedDomain(domain) {
    const data = await this.get(['blockedDomains']);
    const domains = data.blockedDomains || {};
    domains[domain] = (domains[domain] || 0) + 1;
    await this.set({ blockedDomains: domains });
    return domains[domain];
  },

  async getModes() {
    const data = await this.get(['modes']);
    return data.modes || {
      focus: { name: 'Focus', icon: '🎯', whitelist: [], active: false, color: '#7c3aed' },
      study: { name: 'Study', icon: '📚', whitelist: [], active: false, color: '#06d6a0' },
      work: { name: 'Work', icon: '💼', whitelist: [], active: false, color: '#0984e3' }
    };
  },

  async setModes(modes) {
    await this.set({ modes });
  },

  async getActiveMode() {
    const modes = await this.getModes();
    for (const [key, mode] of Object.entries(modes)) {
      if (mode.active) return { key, ...mode };
    }
    return null;
  },

  async activateMode(modeKey) {
    const modes = await this.getModes();
    Object.values(modes).forEach(m => m.active = false);
    if (modes[modeKey]) modes[modeKey].active = true;
    await this.set({ modes });
    return modes[modeKey];
  },

  async deactivateAllModes() {
    const modes = await this.getModes();
    Object.values(modes).forEach(m => m.active = false);
    await this.set({ modes });
  },

  async addMode(key, name, icon, color) {
    const modes = await this.getModes();
    modes[key] = { name, icon: icon || '📌', whitelist: [], active: false, color: color || '#7c3aed' };
    await this.set({ modes });
    return modes[key];
  },

  async removeMode(key) {
    const modes = await this.getModes();
    delete modes[key];
    await this.set({ modes });
  },

  async updateModeWhitelist(key, whitelist) {
    const modes = await this.getModes();
    if (modes[key]) {
      modes[key].whitelist = whitelist;
      await this.set({ modes });
    }
  },

  async isUrlAllowedByActiveMode(url) {
    const activeMode = await this.getActiveMode();
    if (!activeMode) return true;
    const domain = this.extractDomain(url);
    return activeMode.whitelist.some(w => {
      const wd = this.extractDomain(w);
      return domain === wd || domain.endsWith('.' + wd);
    });
  },

  async getUnblockState() {
    const data = await this.get([
      CONSTANTS.STORAGE_KEYS.UNBLOCK_STATE,
      CONSTANTS.STORAGE_KEYS.UNBLOCK_TEMPORARY
    ]);
    return {
      state: data[CONSTANTS.STORAGE_KEYS.UNBLOCK_STATE] || {
        delayActive: false,
        delayCompleted: false,
        delayEnd: null,
        pendingUnblock: null,
        deterrentSentence: null
      },
      temporary: data[CONSTANTS.STORAGE_KEYS.UNBLOCK_TEMPORARY] || {
        active: false,
        site: null,
        expiresAt: null
      }
    };
  },

  async setUnblockState(state) {
    await this.set({ [CONSTANTS.STORAGE_KEYS.UNBLOCK_STATE]: state });
  },

  async setTemporaryUnblock(site, durationMs) {
    const expiresAt = Date.now() + durationMs;
    await this.set({
      [CONSTANTS.STORAGE_KEYS.UNBLOCK_TEMPORARY]: {
        active: true,
        site,
        expiresAt
      }
    });
    return expiresAt;
  },

  async clearTemporaryUnblock() {
    await this.set({
      [CONSTANTS.STORAGE_KEYS.UNBLOCK_TEMPORARY]: {
        active: false,
        site: null,
        expiresAt: null
      }
    });
  },

  async isSiteUnblocked(site) {
    const temp = await this.getUnblockState();
    if (!temp.temporary.active) return false;

    const domain = this.extractDomain(site);
    const blockedDomain = this.extractDomain(temp.temporary.site);

    if (domain === blockedDomain || domain.endsWith('.' + blockedDomain)) {
      if (Date.now() < temp.temporary.expiresAt) {
        return true;
      } else {
        await this.clearTemporaryUnblock();
        return false;
      }
    }
    return false;
  },

  extractDomain(url) {
    try {
      if (!url.includes('://')) {
        url = 'https://' + url;
      }
      const hostname = new URL(url).hostname;
      return hostname.replace(/^www\./, '');
    } catch {
      return url.replace(/^www\./, '');
    }
  },

  async resetDailyQuotas() {
    const today = new Date().toISOString().split('T')[0];
    const data = await this.get([CONSTANTS.STORAGE_KEYS.DAILY_QUOTA_RESET, CONSTANTS.STORAGE_KEYS.QUOTAS]);
    const lastReset = data[CONSTANTS.STORAGE_KEYS.DAILY_QUOTA_RESET];

    if (lastReset !== today) {
      const quotas = data[CONSTANTS.STORAGE_KEYS.QUOTAS] || {};
      Object.keys(quotas).forEach(site => {
        quotas[site].used = 0;
      });
      await this.set({
        [CONSTANTS.STORAGE_KEYS.DAILY_QUOTA_RESET]: today,
        [CONSTANTS.STORAGE_KEYS.QUOTAS]: quotas
      });
      return true;
    }
    return false;
  },

  async isQuotaExceeded(site) {
    const quotas = await this.getQuotas();
    const domain = this.extractDomain(site);

    if (!quotas[domain]) return false;

    const quota = quotas[domain];
    return quota.used >= quota.limit;
  },

  async updateQuotaUsage(site, seconds) {
    const quotas = await this.getQuotas();
    const domain = this.extractDomain(site);

    if (!quotas[domain]) {
      return null;
    }

    quotas[domain].used += seconds;
    await this.set({ [CONSTANTS.STORAGE_KEYS.QUOTAS]: quotas });
    return quotas[domain];
  }
};

if (typeof window !== 'undefined') {
  window.StorageUtils = StorageUtils;
}
