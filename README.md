# Time Guardian

Advanced time management Chrome extension with strict website blocking, daily quotas, Pomodoro timer, and anti-bypass security.

## Features

### Website Blocking
- Block specific URLs or entire domains
- Category-based blocking (Social Media)
- Whitelist mode (block everything except essential sites)

### Screen Time Tracking
- Continuous monitoring of browsing time
- Per-site usage statistics
- Daily totals and history

### Daily Quotas
- Set time limits for specific websites
- Automatic blocking when limits are reached
- Daily reset at midnight

### Pomodoro Timer
- Customizable work/break durations
- Session tracking
- Visual notifications

### Anti-Bypass Security
- SHA-256 hashed password (un-resettable)
- 60-second unblock delay
- Deterrent sentence typing requirement
- Third-party password setup support

### Force Majeure
- 5-minute emergency access
- 2 uses per day maximum
- Does not override daily quotas

## Installation

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable "Developer mode" in the top right
3. Click "Load unpacked" and select the `time-guardian` folder
4. The extension icon will appear in your toolbar

## First Time Setup

1. Click the extension icon
2. Set a strong password (minimum 8 characters)
3. **Important**: This password cannot be changed or recovered!

## Usage

### Blocking Sites
1. Click the extension icon
2. Click "Add Site" and enter the domain
3. The site will be blocked immediately

### Using Whitelist Mode
1. Open extension options
2. Enable "Whitelist Mode"
3. Add sites that should be accessible

### Setting Quotas
1. Open extension options
2. Scroll to "Daily Quotas"
3. Enter site and time limit in minutes

### Pomodoro Timer
1. Click the extension icon
2. Click "Start" to begin a focus session
3. Timer will notify when session/break ends

### Emergency Access (Force Majeure)
1. On a blocked page, click "Force Majeure"
2. You get 5 minutes of access
3. Limited to 2 uses per day

## Security Notes

- Password is stored as SHA-256 hash
- Password cannot be changed once set
- Password cannot be recovered
- To reset: reinstall the extension
- All security logic runs in service worker

## File Structure

```
time-guardian/
├── manifest.json          # Extension configuration
├── service-worker.js      # Background service worker
├── popup/                 # Extension popup UI
├── options/               # Settings page
├── content/               # Content scripts
├── lib/                   # Core libraries
├── ui/                    # UI components
├── icons/                 # Extension icons
└── _locales/              # Localization
```

## Development

The extension uses Manifest V3 and Chrome's declarativeNetRequest API for blocking.

### Key APIs Used
- `chrome.declarativeNetRequest` - Dynamic blocking rules
- `chrome.storage.local` - Persistent storage
- `chrome.alarms` - Timer management
- `chrome.tabs` - Tab monitoring
- `chrome.notifications` - User notifications

## License

MIT License
