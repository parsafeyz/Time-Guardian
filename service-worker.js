importScripts('lib/constants.js', 'lib/crypto.js', 'lib/storage.js', 'lib/blocking.js', 'lib/tracking.js', 'lib/categories.js');

TrackingUtils.startTracking();

chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === 'install') {
    await initializeExtension();
  } else if (details.reason === 'update') {
    await updateExtension();
  }
});

chrome.runtime.onStartup.addListener(async () => {
  await TrackingUtils.startTracking();
  chrome.alarms.create('dailyReset', {
    when: getNextMidnight(),
    periodInMinutes: 24 * 60
  });
  chrome.alarms.create('checkUnblockExpiry', {
    periodInMinutes: 1
  });
});

async function initializeExtension() {
  await StorageUtils.set({
    [CONSTANTS.STORAGE_KEYS.BLOCKED_CATEGORIES]: CONSTANTS.DEFAULTS.BLOCKED_CATEGORIES,
    [CONSTANTS.STORAGE_KEYS.WHITELIST_MODE]: CONSTANTS.DEFAULTS.WHITELIST_MODE,
    [CONSTANTS.STORAGE_KEYS.WHITELIST_URLS]: CONSTANTS.DEFAULTS.WHITELIST_URLS,
    [CONSTANTS.STORAGE_KEYS.QUOTAS]: CONSTANTS.DEFAULTS.QUOTAS
  });

  await TrackingUtils.startTracking();

  chrome.alarms.create('dailyReset', {
    when: getNextMidnight(),
    periodInMinutes: 24 * 60
  });

  chrome.alarms.create('checkUnblockExpiry', {
    periodInMinutes: 1
  });

  chrome.notifications.create('welcome', {
    type: 'basic',
    iconUrl: 'icons/icon128.png',
    title: 'Time Guardian Installed',
    message: 'Welcome! Set up your password in the extension options to get started.'
  });
}

async function updateExtension() {
  // No dynamic rules to update - blocking handled by content script
}

function getNextMidnight() {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  return midnight.getTime();
}

chrome.alarms.onAlarm.addListener(async (alarm) => {
  switch (alarm.name) {
    case 'updateTracking':
      await TrackingUtils.handleTrackingAlarm();
      break;

    case 'dailyReset':
      await StorageUtils.resetDailyQuotas();
      break;

    case 'forceMajeureExpiry':
      const fmState = await StorageUtils.getForceMajeureState();
      if (fmState.active) {
        fmState.active = false;
        await StorageUtils.setForceMajeureState(fmState);
        TrackingUtils.notifyForceMajeureExpired();
      }
      break;

    case 'checkUnblockExpiry':
      await TrackingUtils.checkUnblockExpiry();
      break;

    case 'unblockDelayComplete':
      await handleUnblockDelayComplete();
      break;
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  handleMessage(message, sender).then(sendResponse).catch(error => {
    sendResponse({ success: false, error: error.message });
  });
  return true;
});

async function handleMessage(message, sender) {
  switch (message.type) {
    case CONSTANTS.MESSAGES.GET_STATUS:
      return await getStatus();

    case CONSTANTS.MESSAGES.SET_PASSWORD:
      return await handleSetPassword(message.password);

    case CONSTANTS.MESSAGES.UNBLOCK_REQUEST:
      return await handleUnblockRequest(message.site);

    case CONSTANTS.MESSAGES.UNBLOCK_VERIFY:
      return await handleUnblockVerify(message.password);

    case CONSTANTS.MESSAGES.UPDATE_RULES:
      return await handleUpdateRules(message.rules);

    case CONSTANTS.MESSAGES.FORCE_MAJEURE:
      return await handleForceMajeure();

    case CONSTANTS.MESSAGES.GET_DETERRENT:
      return await handleGetDeterrent();

    case CONSTANTS.MESSAGES.BLOCKED_SITE:
      return await handleBlockedSite(message.url);

    case 'VERIFY_PASSWORD':
      return await handleVerifyPassword(message.password);

    case 'TRACK_BLOCKED_ATTEMPT':
      await StorageUtils.incrementBlockedAttempts();
      await StorageUtils.incrementBlockedDomain(message.domain);
      return { success: true };

    case 'GET_MODES':
      return { success: true, modes: await StorageUtils.getModes() };

    case 'ACTIVATE_MODE':
      const activated = await StorageUtils.activateMode(message.modeKey);
      return { success: true, mode: activated };

    case 'DEACTIVATE_MODES':
      await StorageUtils.deactivateAllModes();
      return { success: true };

    case 'ADD_MODE':
      const newMode = await StorageUtils.addMode(message.key, message.name, message.icon, message.color);
      return { success: true, mode: newMode };

    case 'REMOVE_MODE':
      await StorageUtils.removeMode(message.modeKey);
      return { success: true };

    case 'UPDATE_MODE_WHITELIST':
      await StorageUtils.updateModeWhitelist(message.modeKey, message.whitelist);
      return { success: true };

    case 'GET_ACTIVE_MODE':
      const activeMode = await StorageUtils.getActiveMode();
      return { success: true, activeMode };

    default:
      return { success: false, error: 'Unknown message type' };
  }
}

async function getStatus() {
  const passwordState = await StorageUtils.getPasswordState();
  const blockingState = await StorageUtils.getBlockingState();
  const forceMajeure = await StorageUtils.getForceMajeureState();
  const unblockState = await StorageUtils.getUnblockState();
  const todayStats = await TrackingUtils.getTodayStats();
  const blockedAttempts = await StorageUtils.getBlockedAttempts();
  const blockedDomains = await StorageUtils.getBlockedDomains();
  const quotas = await StorageUtils.getQuotas();
  const modes = await StorageUtils.getModes();
  const activeMode = await StorageUtils.getActiveMode();
  const customCatData = await StorageUtils.get(['customCategories']);
  const customCategories = customCatData.customCategories || {};

  return {
    success: true,
    data: {
      isPasswordSet: passwordState.isSet,
      blockedUrls: blockingState.blockedUrls,
      blockedCategories: blockingState.blockedCategories,
      whitelistMode: blockingState.whitelistMode,
      whitelistUrls: blockingState.whitelistUrls,
      forceMajeure: {
        active: forceMajeure.active,
        expiresAt: forceMajeure.expiresAt,
        usageCount: forceMajeure.usageCount,
        maxDaily: CONSTANTS.DEFAULTS.FORCE_MAJEURE_MAX_DAILY
      },
      unblock: unblockState,
      todayStats: todayStats,
      blockedAttempts: blockedAttempts,
      blockedDomains: blockedDomains,
      quotas: quotas,
      modes: modes,
      activeMode: activeMode ? activeMode.key : null,
      customCategories: customCategories,
      categories: CategoriesUtils.getCategoryStats()
    }
  };
}

async function handleSetPassword(password) {
  if (!password || password.length < 8) {
    return { success: false, error: 'Password must be at least 8 characters' };
  }

  const existing = await StorageUtils.getPasswordState();
  if (existing.isSet) {
    return { success: false, error: 'Password cannot be changed once set' };
  }

  await StorageUtils.setPassword(password);
  return { success: true };
}

async function handleVerifyPassword(password) {
  if (!password) {
    return { success: false, error: 'Password required' };
  }

  const passwordState = await StorageUtils.getPasswordState();
  if (!passwordState.isSet) {
    return { success: false, error: 'No password set' };
  }

  const valid = await CryptoUtils.verifyPassword(password, passwordState.hash, passwordState.salt);
  return { success: valid, error: valid ? null : 'Invalid password' };
}

async function handleUnblockRequest(site) {
  const existing = await StorageUtils.getPasswordState();
  if (!existing.isSet) {
    return { success: false, error: 'No password set. Cannot request unblock.' };
  }

  const unblockState = await StorageUtils.getUnblockState();

  if (unblockState.state.delayActive && !unblockState.state.delayCompleted) {
    const remaining = unblockState.state.delayEnd - Date.now();
    if (remaining > 0) {
      return { success: false, error: 'Delay still in progress', remaining };
    }
  }

  const deterrent = CryptoUtils.getRandomSentence();

  await StorageUtils.setUnblockState({
    delayActive: true,
    delayCompleted: false,
    delayEnd: Date.now() + CONSTANTS.DEFAULTS.UNBLOCK_DELAY_MS,
    pendingUnblock: site,
    deterrentSentence: deterrent
  });

  await chrome.alarms.create('unblockDelayComplete', {
    when: Date.now() + CONSTANTS.DEFAULTS.UNBLOCK_DELAY_MS
  });

  return {
    success: true,
    delayMs: CONSTANTS.DEFAULTS.UNBLOCK_DELAY_MS,
    deterrentSentence: deterrent
  };
}

async function handleUnblockVerify(password) {
  const unblockState = await StorageUtils.getUnblockState();

  if (!unblockState.state.pendingUnblock) {
    return { success: false, error: 'No pending unblock request' };
  }

  const delayCompleted = unblockState.state.delayCompleted ||
    (unblockState.state.delayActive && Date.now() >= unblockState.state.delayEnd);

  if (!delayCompleted) {
    return { success: false, error: 'Delay not completed yet' };
  }

  const passwordState = await StorageUtils.getPasswordState();
  const valid = await CryptoUtils.verifyPassword(password, passwordState.hash, passwordState.salt);

  if (!valid) {
    await StorageUtils.setUnblockState({
      delayActive: false,
      delayEnd: null,
      pendingUnblock: null,
      deterrentSentence: null
    });
    return { success: false, error: 'Invalid password' };
  }

  await StorageUtils.setTemporaryUnblock(
    unblockState.state.pendingUnblock,
    CONSTANTS.DEFAULTS.UNBLOCK_TEMPORARY_MS
  );

  await StorageUtils.setUnblockState({
    delayActive: false,
    delayEnd: null,
    pendingUnblock: null,
    deterrentSentence: null
  });

  return {
    success: true,
    site: unblockState.state.pendingUnblock,
    expiresAt: Date.now() + CONSTANTS.DEFAULTS.UNBLOCK_TEMPORARY_MS
  };
}

async function handleUnblockDelayComplete() {
  const unblockState = await StorageUtils.getUnblockState();
  unblockState.state.delayActive = false;
  unblockState.state.delayCompleted = true;
  await StorageUtils.setUnblockState(unblockState.state);
}

async function handleUpdateRules(rules) {
  if (rules.blockedUrls !== undefined) {
    await StorageUtils.setBlockingState({ blockedUrls: rules.blockedUrls });
  }
  if (rules.blockedCategories !== undefined) {
    await StorageUtils.setBlockingState({ blockedCategories: rules.blockedCategories });
  }
  if (rules.whitelistMode !== undefined) {
    await StorageUtils.setBlockingState({ whitelistMode: rules.whitelistMode });
  }
  if (rules.whitelistUrls !== undefined) {
    await StorageUtils.setBlockingState({ whitelistUrls: rules.whitelistUrls });
  }

  return { success: true };
}

async function handleForceMajeure() {
  const fmState = await StorageUtils.getForceMajeureState();

  const today = new Date().toISOString().split('T')[0];
  if (fmState.lastUsedDate !== today) {
    fmState.usageCount = 0;
    fmState.lastUsedDate = today;
  }

  if (fmState.usageCount >= CONSTANTS.DEFAULTS.FORCE_MAJEURE_MAX_DAILY) {
    return { success: false, error: 'Daily Force Majeure limit reached' };
  }

  fmState.active = true;
  fmState.activatedAt = Date.now();
  fmState.expiresAt = Date.now() + CONSTANTS.DEFAULTS.FORCE_MAJEURE_DURATION_MS;
  fmState.usageCount++;

  await StorageUtils.setForceMajeureState(fmState);

  await chrome.alarms.create('forceMajeureExpiry', {
    when: fmState.expiresAt
  });

  return {
    success: true,
    expiresAt: fmState.expiresAt,
    remaining: CONSTANTS.DEFAULTS.FORCE_MAJEURE_DURATION_MS,
    usageCount: fmState.usageCount
  };
}

async function handleGetDeterrent() {
  const unblockState = await StorageUtils.getUnblockState();
  return {
    success: true,
    sentence: unblockState.state.deterrentSentence || CryptoUtils.getRandomSentence()
  };
}

async function handleBlockedSite(url) {
  const domain = StorageUtils.extractDomain(url);
  const categories = CategoriesUtils.getCategoriesForUrl(domain);

  return {
    success: true,
    domain,
    categories,
    timestamp: Date.now()
  };
}

chrome.tabs.onRemoved.addListener(async (tabId) => {
  if (TrackingUtils.activeTabId === tabId) {
    await TrackingUtils.updateTrackingTime();
    TrackingUtils.activeTabId = null;
    TrackingUtils.activeTabUrl = null;
  }
});

chrome.runtime.onSuspend.addListener(async () => {
  await TrackingUtils.updateTrackingTime();
});
