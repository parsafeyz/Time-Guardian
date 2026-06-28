const BlockingUtils = {
  async getAllBlockedUrls() {
    const state = await StorageUtils.getBlockingState();
    let allBlocked = [...state.blockedUrls];

    state.blockedCategories.forEach(category => {
      const categoryUrls = CONSTANTS.CATEGORIES[category] || [];
      allBlocked = allBlocked.concat(categoryUrls);
    });

    return [...new Set(allBlocked)];
  },

  isUrlBlocked(url, blockedUrls) {
    const domain = StorageUtils.extractDomain(url);

    for (const blockedUrl of blockedUrls) {
      const blockedDomain = StorageUtils.extractDomain(blockedUrl);

      if (domain === blockedDomain || domain.endsWith('.' + blockedDomain)) {
        return true;
      }
    }
    return false;
  },

  async isSiteBlocked(site) {
    const state = await StorageUtils.getBlockingState();
    const domain = StorageUtils.extractDomain(site);

    if (state.whitelistMode) {
      const isWhitelisted = state.whitelistUrls.some(url => {
        const wlDomain = StorageUtils.extractDomain(url);
        return domain === wlDomain || domain.endsWith('.' + wlDomain);
      });
      return !isWhitelisted;
    }

    const allBlocked = await this.getAllBlockedUrls();
    return this.isUrlBlocked(domain, allBlocked);
  },

  async addBlockedUrl(url) {
    const state = await StorageUtils.getBlockingState();
    const cleanUrl = StorageUtils.extractDomain(url);

    if (!state.blockedUrls.includes(cleanUrl)) {
      state.blockedUrls.push(cleanUrl);
      await StorageUtils.setBlockingState({ blockedUrls: state.blockedUrls });
    }
    return state.blockedUrls;
  },

  async removeBlockedUrl(url) {
    const state = await StorageUtils.getBlockingState();
    const cleanUrl = StorageUtils.extractDomain(url);

    state.blockedUrls = state.blockedUrls.filter(u => u !== cleanUrl);
    await StorageUtils.setBlockingState({ blockedUrls: state.blockedUrls });
    return state.blockedUrls;
  },

  async addWhitelistUrl(url) {
    const state = await StorageUtils.getBlockingState();
    const cleanUrl = StorageUtils.extractDomain(url);

    if (!state.whitelistUrls.includes(cleanUrl)) {
      state.whitelistUrls.push(cleanUrl);
      await StorageUtils.setBlockingState({ whitelistUrls: state.whitelistUrls });
    }
    return state.whitelistUrls;
  },

  async removeWhitelistUrl(url) {
    const state = await StorageUtils.getBlockingState();
    const cleanUrl = StorageUtils.extractDomain(url);

    state.whitelistUrls = state.whitelistUrls.filter(u => u !== cleanUrl);
    await StorageUtils.setBlockingState({ whitelistUrls: state.whitelistUrls });
    return state.whitelistUrls;
  },

  async toggleWhitelistMode(enabled) {
    await StorageUtils.setBlockingState({ whitelistMode: enabled });
  },

  async addCategory(category) {
    const state = await StorageUtils.getBlockingState();
    if (!state.blockedCategories.includes(category)) {
      state.blockedCategories.push(category);
      await StorageUtils.setBlockingState({ blockedCategories: state.blockedCategories });
    }
    return state.blockedCategories;
  },

  async removeCategory(category) {
    const state = await StorageUtils.getBlockingState();
    state.blockedCategories = state.blockedCategories.filter(c => c !== category);
    await StorageUtils.setBlockingState({ blockedCategories: state.blockedCategories });
    return state.blockedCategories;
  }
};

if (typeof window !== 'undefined') {
  window.BlockingUtils = BlockingUtils;
}
