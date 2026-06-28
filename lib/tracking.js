const TrackingUtils = {
  activeTabId: null,
  activeTabUrl: null,
  lastUpdateTime: null,
  isTracking: false,

  async startTracking() {
    if (this.isTracking) return;

    this.isTracking = true;

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab && tab.url && !tab.url.startsWith('chrome://')) {
        this.activeTabId = tab.id;
        this.activeTabUrl = StorageUtils.extractDomain(tab.url);
        this.lastUpdateTime = Date.now();
      }
    } catch (e) {
      console.log('Error getting initial tab:', e);
    }

    chrome.tabs.onActivated.addListener(this.handleTabActivated.bind(this));
    chrome.tabs.onUpdated.addListener(this.handleTabUpdated.bind(this));
    chrome.windows.onFocusChanged.addListener(this.handleWindowFocusChanged.bind(this));

    chrome.alarms.create('updateTracking', {
      periodInMinutes: CONSTANTS.DEFAULTS.TRACKING_INTERVAL_MS / 60000
    });
  },

  stopTracking() {
    this.isTracking = false;
    chrome.tabs.onActivated.removeListener(this.handleTabActivated.bind(this));
    chrome.tabs.onUpdated.removeListener(this.handleTabUpdated.bind(this));
    chrome.windows.onFocusChanged.removeListener(this.handleWindowFocusChanged.bind(this));
    chrome.alarms.clear('updateTracking');
  },

  handleTabActivated(activeInfo) {
    this.updateTrackingTime();
    this.setActiveTab(activeInfo.tabId);
  },

  handleTabUpdated(tabId, changeInfo, tab) {
    if (changeInfo.status === 'complete' && tab.active) {
      this.updateTrackingTime();
      this.setActiveTab(tabId);
    }
  },

  handleWindowFocusChanged(windowId) {
    if (windowId === chrome.windows.WINDOW_ID_NONE) {
      this.updateTrackingTime();
      this.activeTabId = null;
      this.activeTabUrl = null;
    } else {
      this.setActiveTabToCurrent();
    }
  },

  async setActiveTab(tabId) {
    try {
      const tab = await chrome.tabs.get(tabId);
      if (tab && tab.url && !tab.url.startsWith('chrome://')) {
        this.activeTabId = tabId;
        this.activeTabUrl = StorageUtils.extractDomain(tab.url);
        this.lastUpdateTime = Date.now();
      }
    } catch (e) {
      console.log('Error setting active tab:', e);
    }
  },

  async setActiveTabToCurrent() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab) {
        this.setActiveTab(tab.id);
      }
    } catch (e) {
      console.log('Error getting current tab:', e);
    }
  },

  async updateTrackingTime() {
    if (!this.activeTabUrl || !this.lastUpdateTime) return;

    const now = Date.now();
    const elapsed = Math.floor((now - this.lastUpdateTime) / 1000);

    if (elapsed <= 0) return;

    await StorageUtils.updateScreenTime(this.activeTabUrl, elapsed);
    await StorageUtils.updateQuotaUsage(this.activeTabUrl, elapsed);

    const quotaExceeded = await StorageUtils.isQuotaExceeded(this.activeTabUrl);
    if (quotaExceeded) {
      this.notifyQuotaExceeded(this.activeTabUrl);
    }

    this.lastUpdateTime = now;
  },

  async handleTrackingAlarm() {
    await this.updateTrackingTime();
    await this.checkForceMajeureExpiry();
    await this.checkUnblockExpiry();
  },

  async checkForceMajeureExpiry() {
    const fmState = await StorageUtils.getForceMajeureState();
    if (fmState.active && Date.now() >= fmState.expiresAt) {
      fmState.active = false;
      await StorageUtils.setForceMajeureState(fmState);
      this.notifyForceMajeureExpired();
    }
  },

  async checkUnblockExpiry() {
    const temp = await StorageUtils.getUnblockState();
    if (temp.temporary.active && Date.now() >= temp.temporary.expiresAt) {
      await StorageUtils.clearTemporaryUnblock();
      this.notifyUnblockExpired();
    }
  },

  async notifyQuotaExceeded(site) {
    chrome.notifications.create(`quota-${site}`, {
      type: 'basic',
      iconUrl: 'icons/icon128.png',
      title: 'Daily Quota Reached',
      message: `You've reached your daily limit for ${site}.`
    });
  },

  async notifyForceMajeureExpired() {
    chrome.notifications.create('force-majeure-expired', {
      type: 'basic',
      iconUrl: 'icons/icon128.png',
      title: 'Force Majeure Expired',
      message: 'Your 5-minute emergency access has ended. Blocking rules are back in effect.'
    });
  },

  async notifyUnblockExpired() {
    chrome.notifications.create('unblock-expired', {
      type: 'basic',
      iconUrl: 'icons/icon128.png',
      title: 'Temporary Unblock Expired',
      message: 'Your temporary unblock has ended. The site is now blocked again.'
    });
  },

  async getTodayStats() {
    const today = new Date().toISOString().split('T')[0];
    const screenTime = await StorageUtils.getScreenTime();
    return screenTime[today] || { total: 0, bySite: {} };
  },

  async getSiteUsage(site) {
    const stats = await this.getTodayStats();
    const domain = StorageUtils.extractDomain(site);
    return stats.bySite[domain] || 0;
  }
};

if (typeof window !== 'undefined') {
  window.TrackingUtils = TrackingUtils;
}
