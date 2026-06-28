const CategoriesUtils = {
  getCategories() {
    return CONSTANTS.CATEGORIES;
  },

  getCategoryNames() {
    return Object.keys(CONSTANTS.CATEGORIES);
  },

  getCategoryDisplayName(category) {
    const displayNames = {
      social_media: 'Social Media',
      video_streaming: 'Video Streaming',
      news: 'News',
      gaming: 'Gaming',
      shopping: 'Shopping'
    };
    return displayNames[category] || category;
  },

  getCategoryUrls(category) {
    return CONSTANTS.CATEGORIES[category] || [];
  },

  async getBlockedCategories() {
    const state = await StorageUtils.getBlockingState();
    return state.blockedCategories;
  },

  async addCategory(category) {
    return await BlockingUtils.addCategory(category);
  },

  async removeCategory(category) {
    return await BlockingUtils.removeCategory(category);
  },

  async isCategoryBlocked(category) {
    const blocked = await this.getBlockedCategories();
    return blocked.includes(category);
  },

  async toggleCategory(category, blocked) {
    if (blocked) {
      return await this.addCategory(category);
    } else {
      return await this.removeCategory(category);
    }
  },

  isUrlInCategory(url, category) {
    const domain = StorageUtils.extractDomain(url);
    const categoryUrls = this.getCategoryUrls(category);

    return categoryUrls.some(categoryUrl => {
      const categoryDomain = StorageUtils.extractDomain(categoryUrl);
      return domain === categoryDomain || domain.endsWith('.' + categoryDomain);
    });
  },

  getCategoriesForUrl(url) {
    const result = [];
    const categories = this.getCategories();

    for (const [category, urls] of Object.entries(categories)) {
      if (this.isUrlInCategory(url, category)) {
        result.push(category);
      }
    }

    return result;
  },

  async addCustomUrl(category, url) {
    if (!CONSTANTS.CATEGORIES[category]) {
      CONSTANTS.CATEGORIES[category] = [];
    }

    const cleanUrl = StorageUtils.extractDomain(url);
    if (!CONSTANTS.CATEGORIES[category].includes(cleanUrl)) {
      CONSTANTS.CATEGORIES[category].push(cleanUrl);
    }

    if (await this.isCategoryBlocked(category)) {
      await BlockingUtils.updateDynamicRules();
    }

    return CONSTANTS.CATEGORIES[category];
  },

  async removeCustomUrl(category, url) {
    if (!CONSTANTS.CATEGORIES[category]) return [];

    const cleanUrl = StorageUtils.extractDomain(url);
    CONSTANTS.CATEGORIES[category] = CONSTANTS.CATEGORIES[category].filter(
      u => u !== cleanUrl
    );

    if (await this.isCategoryBlocked(category)) {
      await BlockingUtils.updateDynamicRules();
    }

    return CONSTANTS.CATEGORIES[category];
  },

  getCategoryStats() {
    const categories = this.getCategories();
    const stats = {};

    for (const [category, urls] of Object.entries(categories)) {
      stats[category] = {
        name: this.getCategoryDisplayName(category),
        count: urls.length,
        urls: urls
      };
    }

    return stats;
  }
};

if (typeof window !== 'undefined') {
  window.CategoriesUtils = CategoriesUtils;
}
