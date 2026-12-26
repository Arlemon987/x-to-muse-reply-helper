<div align="center">

<img src="icons/icon128.png" alt="X to Muse Reply Helper logo" width="96" height="96">

# X to Muse Reply Helper

**Select any post on X. Get human-like reply options from Muse, right on the page. Copy, edit, post — yourself.**

[![Version](https://img.shields.io/badge/version-1.3.3-blueviolet)](manifest.json)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-4285F4)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3)
[![Chrome](https://img.shields.io/badge/Chrome-supported-34A853)](https://www.google.com/chrome/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Privacy](https://img.shields.io/badge/privacy-no%20tracking-brightgreen)](https://x-to-muse.twitai.app)

</div>

---

## What it does

X to Muse Reply Helper turns any post you select on X into human-like reply options, written by **Muse in your own open muse.ai tab** — no API key, no developer server, no extra account.

1. **Select** the text of any post on X. A **✦ Send to Muse** button appears right where your selection ends.
2. **Click it.** The selected post is sent to your already-open muse.ai tab in the background and submitted automatically. Your X tab stays in front.
3. **Pick a reply.** Options pop up at the bottom-right of your screen, each with a **Copy** button. Edit any reply in your own words, copy it, and post it yourself.

> **Nothing is ever posted, liked, or followed automatically.** You stay in control of every reply.

![Reply options panel](docs/screenshot-1-replies.png)

## Features

- **One-click flow** — selection button appears exactly where your selection ends; replies return to the same X tab.
- **Fully automatic Muse submission** — types and sends inside your muse.ai tab, with send-button detection, Enter/form fallbacks, and draft restoration if you had an unsent message.
- **Human-like reply engine** — a refined instruction set (see [REPLY-INSTRUCTIONS.md](REPLY-INSTRUCTIONS.md)): one sentence, specific over generic, banned AI-sounding openers and phrases, natural casing/punctuation mixing, opening variety, and a silent "would a real person type this?" test.
- **Deep customization** — 15+ controls, all auto-saved:

  | Setting | Options |
  |---|---|
  | Replies | 3–6 options |
  | Word range | Min / max words (default 5–16) |
  | Type | Balanced, Casual, Technical, Analytical, DeFi, Skeptical, Humor, Supportive, Bullish rational |
  | Language | Auto-detect + 14 languages |
  | Imperfections | Off / Light / Natural / Very raw |
  | Emoji, Questions, Greeting, Mentions, Hashtags | Fine-grained frequency controls |
  | Slang | None / Light / Full CT slang |
  | Creativity, Sentiment, Personal angle, Length mix | Safe→Bold, match/positive/neutral/skeptical, none→strong, mixed/uniform |
  | Anti-repeat memory | Remembers your last 24 replies and avoids repeating ideas, openings, and patterns |
  | Banned words / Must-include / Extra instructions | Your own hard rules, always applied |

- **One-tap presets** — Human Balanced, CT Degen, Professional, Question Starter, Supportive Friend.
- **Account profiles** — switchable instruction profiles for different X accounts, plus the default TwitAI instruction set.
- **Animated generation panel** — spinning gradient orb, live step status, progress bar, shimmer skeletons, staggered reply cards.
- **Draggable, resizable panel** — defaults to bottom-right, remembers its position, double-click header to reset.
- **Editable replies** — tap any reply to rewrite it in your own voice before copying.
- **Private by design** — closed shadow DOM panel, no network calls to X, no analytics, no tracking. Settings and recent replies live only in `chrome.storage` on your device.

![Customization popup](docs/screenshot-2-settings.png)

## How it works

```mermaid
sequenceDiagram
    participant U as You (X tab)
    participant X as content-x.js
    participant B as background.js
    participant M as content-muse.js (muse.ai tab)
    U->>X: Select post text
    X->>U: Show "✦ Send to Muse" at selection end
    U->>X: Click
    X->>B: Selected post text
    B->>B: Build prompt from saved settings + anti-repeat memory
    B->>M: Relay prompt (finds or opens muse.ai tab)
    M->>M: Type into Muse chat, auto-send, wait for marked reply block
    M->>B: Parsed reply options
    B->>X: Relay replies
    X->>U: Panel with editable replies + Copy buttons
```

![How it works](docs/screenshot-3-how-it-works.png)

## Installation

### Chrome Web Store

Listing in preparation (draft ID `hedgmpabokdpddfjmodeepbmkcgonho`). This section will link the store page once review completes.

### Load unpacked (developer mode)

1. Download or clone this repository.
2. Open `chrome://extensions` in Chrome and enable **Developer mode**.
3. Click **Load unpacked** and select the repository folder.
4. Pin the extension, open [muse.ai](https://muse.ai) in a tab (logged in), then select any post on [x.com](https://x.com).

The manifest carries a fixed public key, so the unpacked Extension ID stays `cdfgjgmmofbekinooehikgopglpldpgl` across folders and updates — your settings survive every update. Just replace the files and click **Reload**.

## Requirements

- Google Chrome (Manifest V3)
- A [muse.ai](https://muse.ai) tab open in the same Chrome, logged in to your Muse account. Replies are generated in that tab, appear in your Muse chat history, and use your Muse account.

## Permissions

| Permission | Why |
|---|---|
| `storage` | Save reply settings, panel position, and recent replies (anti-repeat) locally |
| `tabs` | Find your open muse.ai tab (or open one) and relay post/replies between tabs |
| `scripting` | Inject the bundled content script into a muse.ai tab opened before install/update. No remote code |
| Host: `x.com`, `twitter.com` | Selection button + reply panel on X |
| Host: `muse.ai` | Submit the selected post to your Muse chat and read replies back |

## Privacy

No developer server, no analytics, no tracking, no data sale. The post text you select is sent only to your own muse.ai tab when you click the button. Full policy: **https://x-to-muse.twitai.app**

## Project structure

```
├── manifest.json            # MV3 manifest (fixed public key = stable unpacked ID)
├── background.js            # Service worker: prompt builder, tab relay, anti-repeat memory
├── content-x.js             # X page: selection button + animated reply panel (closed shadow DOM)
├── content-muse.js          # muse.ai: auto-type, auto-send, reply parsing, draft restore
├── popup.html / popup.js    # Settings UI: 15+ controls, presets, profiles
├── REPLY-INSTRUCTIONS.md    # The full human-like reply instruction set
├── icons/                   # 16 / 32 / 48 / 128 px icons
└── docs/                    # Screenshots
```

## Roadmap

- [ ] Chrome Web Store public release
- [ ] Side-panel mode (no on-page popup)
- [ ] Per-account automatic profile switching
- [ ] Reply history browser with search

## Disclaimer

Not affiliated with X Corp or Meta. X and Muse are trademarks of their respective owners. Use responsibly: reply like a human, at human speed, and follow X's rules on spam and platform manipulation.

## License

[MIT](LICENSE) © LEMONADE ([@lemonar777](https://x.com/lemonar777))
