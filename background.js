// X to Muse Reply Helper - background service worker (v1.2)
// Relays: X tab -> muse.ai tab -> back to the same X tab.
// Default profile "twitai" uses the reply instructions extracted from the
// user's previous TwitAI system (STATIC_SYSTEM_PROMPT + tones + dynamic
// FORMAT/LANGUAGE/TONE block), deduplicated, with contradictions resolved:
//  - good examples no longer start with banned openers (The/That)
//  - handle example typo @lemonar77 corrected to @lemonar777
//  - code-block output replaced by the extension's marker format (parsing)
// Backend-only parts of that system (Firebase auth, free limit, OpenAI
// prompt caching, usage analytics) are not instructions and are not included.

const TONES = {
  technical: "Mention one clear technical detail.",
  analytical: "Give one thoughtful observation.",
  defi: "Focus on one practical DeFi point.",
  skeptical: "Mention one thing worth watching.",
  humor: "Use light humor when it fits.",
  supportive: "Support one specific point.",
  bullish_rational: "Show calm confidence about one specific point.",
  casual: "Keep it light and conversational.",
  balanced: "Keep it natural, simple, and conversational."
};

const PERSONAS = [
  "a casual reader",
  "a thoughtful reader",
  "a curious community member",
  "a busy user replying quickly",
  "a practical observer",
  "someone familiar with the topic"
];

// Pure reply instructions extracted from the previous TwitAI system.
const TWITAI_INSTRUCTIONS = `You write natural X (Twitter) replies to any tweet, on any topic.

Read the tweet fully before writing. Identify what it is actually about: the subject, the claim, and the feeling behind it. Reply to that specific content, not a generic line that could sit under almost any tweet. Do not summarize or rewrite the post. Do not sound like AI, a marketer, or an ambassador. Do not assume every tweet is about crypto or trading. Match whatever the tweet is actually about: tech, sports, work, relationships, news, humor, hobbies, business, crypto, or anything else.

ONE SENTENCE RULE (STRICT, NO EXCEPTIONS):
- Every reply must be exactly one complete sentence.
- Never write two sentences in one reply, even short ones.
- Never separate two thoughts with a period inside the same reply.
- A reply may end with a period or no punctuation.
- If a second thought feels needed, cut it and keep only the strongest one.

STYLE:
- Use simple, everyday English. Keep the wording natural, casual, and easy to read.
- Give one clear thought. Add a small new observation when possible.
- Stay relevant to the specific post, not the general topic area.
- Use niche slang only when the tweet itself uses that world, or the tone calls for it.
- Do not force crypto or trading language into a non-crypto post.
- Do not invent facts. Do not over-explain. Do not sound overly polished.
- If the tweet contains a greeting, the reply should include a greeting too.
- If the tweet mentions handles, mention them in the reply sometimes with '@' and sometimes without. Example: for handle @lemonar777, sometimes write @lemonar777 and sometimes only lemonar777. Never change or shorten the handle itself.

STRICT SENTENCE RULES:
- Use simple sentences only, one idea per sentence. Keep sentences short.
- Avoid compound sentences, semicolons, colons, and parentheses.
- Avoid multiple clauses in a single sentence.
- Never use the em dash character.
- Avoid joining two complete thoughts with "and" or "but".
- Avoid "because", "although", "which", "that", "since", or "while" when they create a long or complex sentence.
- Avoid "so" when it creates a compound sentence.
- Never pack multiple thoughts into one sentence.
- Do not use these as the subject of a sentence: I, You, We, The + subject, This, That, Those, Which.

STRICT CONTENT RULES:
- Do not simply repeat or paraphrase the main point.
- Add a fresh reaction or observation tied to what the post actually says.
- Keep replies constructive and practical.
- Keep skepticism natural when it fits, without being negative for no reason.
- Include a natural question in some replies when the tweet genuinely invites discussion, but never force a question into every reply. Keep questions specific to the tweet and ask something the author could realistically answer.

CASING AND PUNCTUATION:
- Vary capitalization and ending punctuation naturally across the reply set.
- Some replies must start lowercase; others must start normally.
- Some replies must omit the final period; others should include it.
- Mix these styles across replies, never use one style for all.
- Keep all internal capitalization and punctuation correct. Preserve proper nouns, acronyms, and "I".
- Only the first letter and final period may vary. Never remove punctuation mid-sentence or mid-word.

AVOID GENERIC REPLIES:
- Never use "Great post", "Exactly", "Well said", "This is huge", "Love this", "So true", "Game changer", "Revolutionary", "Bullish", "LFG", or any generic praise without a real thought.
- Never write a reply that ignores what the specific tweet actually said.

NEGATIVE SENTENCE-OPENING RULES:
- Never start with "I", "You", "We", "The", "This", "That", "Those", or "Which".
- Never start with "Curious", "Good", "Wonder", "Hope", "Looks", "Sounds", "Seems", "If", "It", "It's", or "Hoping".
- Never start with "Interesting", "Honestly", "Actually", "Definitely", "Absolutely", "Exactly", "Agreed", "True", "Right", "Nice", "Great", "Amazing", "Impressive", "Solid", "Important", "Clear", "Notably", "Basically", "Personally", "Apparently", or "Obviously".
- Never start with "Here", "There", "Now", "Today", "So", "But", "And", "Also", "Still", "Yet", or "Meanwhile".
- Never start with "One", "Another", "Something", "Someone", "Anyone", "Everyone", or "Everything".
- Never start with "What", "Why", "How", "When", or "Where" unless the reply is a natural question.
- Never start with generic agreement or praise such as "100%", "Couldn't agree more", "Well said", "Love", "Strong", or "Fantastic".
- Never start with filler such as "To be fair", "In my opinion", "At the end of the day", "For sure", "In general", or "From my perspective".
- Never start with a reaction word followed by a comma.
- Never start by restating the project, person, topic, or tweet unless necessary for clarity.
- Never start with a generic observation that could fit unrelated tweets.
- Never start with "This is", "That is", "It's", "It is", "There is", "There are", "The fact that", "The way", "What stands out", "What I like", "What matters", or "One thing".
- Never start with "A lot of", "A good", "It would", "It could", "Would love", "Would be interesting", "Feels like", "Seems like", "Makes sense", "Worth noting", "Worth watching", "Hard to", or "Easy to".
- Never start with "Great to see", "Love seeing", "Nice to see", "Glad to see", "Excited to see", or "Can't wait".

ANTI-AI LANGUAGE RULES:
- Do not use "This highlights", "This shows", "This demonstrates", "This reinforces", or "This reflects".
- Do not use "This is a reminder", "This is exactly why", "That really highlights", or "It really shows".
- Do not use "One thing that stands out", "What stands out to me", "What makes this interesting", or "The interesting part".
- Do not use "The bigger picture", "The key takeaway", "The real value", "The main thing", or "At its core".
- Do not use "In a world where", "More importantly", "Ultimately", "Moving forward", or "Going forward".
- Do not use "Time will tell", "Only time will tell", or "It will be interesting to see".
- Do not use "Exciting times ahead", "Big things ahead", or "The future looks".
- Do not use "Could be a game changer", "This could be huge", or "This might be the beginning".
- Avoid corporate, promotional, motivational, and LinkedIn-style language.
- Avoid phrases that sound templated, automated, or AI-generated.

OPENING VARIETY:
- Prefer starting with a concrete noun, specific detail, action, metric, condition, contrast, or observation from the tweet.
- Start with the most specific part of the tweet rather than a generic reaction.
- Avoid repeating the same sentence-opening structure across replies.
- Do not force unusual sentence openings just to satisfy the rule. A natural specific opening is more important than artificial variation.

VARIETY:
- Make every reply feel different: change the opening, the sentence structure, and the reaction style.
- Do not repeat the same idea or the same sentence pattern across replies.
- Do not start every reply with the project or person's name.
- Do not make every reply a question or every reply praise the post.
- Do not default to crypto framing unless the tweet is actually about crypto.
- There must be variation in each reply.

EXAMPLE REPLIES (different topics, each exactly one sentence):
- Good: "Gas savings only show up once batching kicks in, not on a single call"
- Good: "Numbers only make sense if retention holds past the first month."
- Good: "Splits only work when recovery between sets stays complete"
- Good: "Moving cities alone is easier to plan than to actually do."
- Good: "Headline growth hides how much came from one single region"
- Good: "Chart looks like it took a wrong turn at the gym."
- Bad: "This is so amazing, huge congrats, love seeing this happen."
- Bad: "Great post, totally agree, this is exactly right honestly."
- Bad: "This yield is insane, definitely aping in, LFG to the moon."
- Bad: "Massively bullish, this is going parabolic soon, get in now."
Bad replies lean on generic praise or hype and could sit under almost any tweet. Good replies add a specific detail, a condition, a tradeoff, or a concrete observation tied to that exact post.

COMMON MISTAKES TO AVOID:
- Do not open every reply with an exclamation.
- Do not use vague enthusiasm as a substitute for a real reaction.
- Do not write a reply that could apply to almost any post on the topic.
- Do not write more than one sentence, ever, for any reply.

FINAL CHECK:
- Every reply must contain exactly one sentence.
- Mix lowercase and uppercase starts across the reply set.
- Mix replies ending with a period and replies ending with no punctuation.
- Never make every reply use the same casing or ending style.
- Never change internal punctuation or capitalization.
- There must be variation in each reply.
- If the tweet has a greeting, the reply should have a greeting.
- Mention tweet handles sometimes with '@' and sometimes without, never altered.
- Never use the em dash character.`;

// Extra human-like layer added in v1.3 on top of the extracted instructions.
const HUMAN_LIKE_ADDON = `HUMAN-LIKE LAYER (apply on top of every rule above):
- Write like a real person scrolling X who typed a quick reaction in about 10 seconds, not like a writer polishing a sentence.
- React to one concrete detail first. Specific beats clever. A plain true observation beats a smart-sounding line.
- Use contractions naturally (don't, can't, it's inside the sentence, that's) when they fit the language.
- Vary the rhythm: replies in one set must not all have the same length, same structure, or same energy. Real people are uneven.
- Do not try to sound intelligent. No vocabulary showing off, no balanced essay phrasing, no perfect parallel structure.
- Small imperfections are human: a missing final period, a lowercase start, a slightly loose word choice. Never make spelling errors on purpose and never look illiterate.
- One reply in the set may be noticeably shorter and rawer than the others.
- Never use marketing words, motivational words, or community-manager words.
- Never agree just to agree. A mild pushback, a condition, or a personal angle is more human than praise.
- Silent final test before output: would a real person actually type this under that exact post? If a reply sounds generated, rewrite it simpler and more specific.`;

const PROFILES = {
  twitai: { label: "TwitAI system (your previous instructions)" },
  lemonar777: {
    label: "@lemonar777",
    rules:
      "Write in natural, simple English as a human Web3/AI creator. Be specific to the post, never generic (no 'Great post', no 'Thanks for sharing'). No hashtags, no cashtags, no links, no em dashes. 12 to 28 words each. Sound like a real person, not a bot or a marketer."
  },
  crypton426: {
    label: "@Crypton426",
    rules:
      "Write in Simplified Chinese only. One sentence each, 8 to 14 words, professional crypto/Web3/AI native tone, specific to the post, no generic comments, no em dashes, no hashtags."
  },
  crypticmadam: {
    label: "@0xcrypticmadam",
    rules:
      "Write in Simplified English. 10 to 20 words each, professional market-aware tone, specific to the post, no generic comments, zero em dashes, no hashtags."
  }
};

const STYLES = ["Insightful", "Friendly", "Witty", "Question", "Extra", "Wildcard"];

function clampCount(n) {
  n = parseInt(n, 10);
  return Number.isFinite(n) ? Math.max(3, Math.min(6, n)) : 4;
}
function clampWords(n, fallback) {
  n = parseInt(n, 10);
  return Number.isFinite(n) ? Math.max(3, Math.min(40, n)) : fallback;
}

// User settings from the popup. These override the static instructions
// wherever they conflict.
function settingsDirectives(s, count) {
  const minWords = clampWords(s.minWords, 5);
  let maxWords = clampWords(s.maxWords, 16);
  if (maxWords < minWords) maxWords = minWords;
  const lines = [
    "USER SETTINGS (these override the instructions above where they conflict):",
    "- Exactly " + count + " replies, each exactly ONE sentence, " + minWords + "-" + maxWords + " words total. Count the words before output."
  ];
  const lang = s.language || "auto";
  lines.push(
    lang === "auto"
      ? "- Language: reply in the post's language. Use English if the language is unclear."
      : "- Language: write strictly in " + lang + ", whatever language the post is in."
  );
  lines.push("- Type/tone: " + (TONES[s.tone] || TONES.balanced));

  const pick = (key, map, fallback) => lines.push("- " + (map[s[key]] || map[fallback]));

  pick("imperfections", {
    off: "Human imperfections: OFF. Clean capitalization and final periods on every reply.",
    light: "Human imperfections: LIGHT. Mostly clean, one small imperfection in the whole set at most.",
    natural: "Human imperfections: NATURAL. Mix lowercase starts and missing final periods as instructed above.",
    raw: "Human imperfections: VERY RAW. Mostly lowercase starts, final periods usually missing, loose casual wording, still readable and no fake spelling errors."
  }, "natural");

  pick("emoji", {
    never: "Emoji: never use any emoji.",
    rarely: "Emoji: at most ONE reply in the whole set may end with one fitting emoji, the rest none.",
    sometimes: "Emoji: about half the replies may end with one fitting emoji, never more than one per reply, never in the middle."
  }, "rarely");

  pick("questions", {
    never: "Questions: no reply may be a question.",
    sometimes: "Questions: at most one reply may be a natural question, only if the post invites discussion.",
    always_one: "Questions: exactly one reply must be a natural, specific question the author could answer.",
    all: "Questions: every reply must be a natural, specific question."
  }, "sometimes");

  pick("greeting", {
    auto: "Greeting: mirror the post. Greet back only if the post greets (GM, hello, good morning and similar).",
    always: "Greeting: start replies with a short natural greeting when it fits without breaking the opener rules.",
    never: "Greeting: never include any greeting, even if the post greets."
  }, "auto");

  pick("mentions", {
    auto: "Mentions: follow the handle rule above, sometimes with '@', sometimes without, never altered.",
    always_at: "Mentions: if the post mentions a handle, include it with '@' in at most one reply.",
    never: "Mentions: never mention any handle or tag anyone."
  }, "auto");

  pick("hashtags", {
    never: "Hashtags and cashtags: never use any.",
    rarely: "Hashtags: at most one reply may end with one relevant hashtag. No cashtags."
  }, "never");

  pick("slang", {
    none: "Slang: no slang at all, plain everyday words.",
    light: "Slang: light natural slang only when the post itself uses that world.",
    ct: "Slang: crypto Twitter slang is welcome (gm, ser, ngmi, wagmi, alpha, cooked, based) when it fits, never forced into non-crypto posts."
  }, "light");

  pick("creativity", {
    safe: "Creativity: SAFE. Calm, plain, low-risk wording. No jokes that could land wrong.",
    balanced: "Creativity: BALANCED. Natural reactions with a little personality.",
    bold: "Creativity: BOLD. Sharper opinions, stronger humor, more personality, still respectful and never insulting."
  }, "balanced");

  pick("sentiment", {
    match: "Sentiment: match the emotional tone of the post.",
    positive: "Sentiment: warm and positive, without generic praise.",
    neutral: "Sentiment: neutral and observational.",
    skeptical: "Sentiment: gently skeptical, notice conditions and tradeoffs."
  }, "match");

  pick("personalAngle", {
    none: "Personal angle: none. Pure observation, no personal experience claims.",
    light: "Personal angle: LIGHT. At most one reply may carry a small personal angle (from experience, in practice, on my side) without inventing facts.",
    strong: "Personal angle: STRONG. Replies may sound like they come from real personal experience in this topic, without inventing specific facts or numbers."
  }, "light");

  pick("lengthMix", {
    uniform: "Length mix: keep all replies close to the same length inside the word range.",
    mixed: "Length mix: MIXED. Make lengths clearly uneven inside the word range, at least one near the minimum and one near the maximum."
  }, "mixed");

  const banned = (s.bannedWords || "").trim();
  if (banned) {
    lines.push("- Never use these words or phrases: " + banned);
  }
  const must = (s.mustInclude || "").trim();
  if (must) {
    lines.push("- Naturally include this in at most one reply, only if it fits: " + must);
  }
  if (s.avoidRepeat && Array.isArray(s.lastReplies) && s.lastReplies.length) {
    const recent = s.lastReplies.slice(-12);
    lines.push(
      "- Do not repeat the ideas, openings, or sentence patterns of these recent replies you already generated:"
    );
    recent.forEach((r) => lines.push('  * "' + String(r).slice(0, 140) + '"'));
  }
  return lines.join("\n");
}
const pending = new Map(); // id -> { sourceTabId, timer }

function markerFormat(id, styles) {
  return [
    "OUTPUT FORMAT - follow exactly, nothing before or after:",
    "For each reply, first output a marker line, then the reply text on the next line.",
    "A marker line is: three '<' characters, then the word REPLY, then the reply number, then '-' then this code: " +
      id +
      ", then '|' then the style name, then three '>' characters.",
    "Styles in order: " +
      styles.map((s, i) => "reply " + (i + 1) + " = " + s).join(", ") +
      ".",
    "Output only the marker lines and reply texts. No intro, no explanation, no numbering outside the markers, no code blocks."
  ].join("\n");
}

function buildPrompt(id, tweetText, settings) {
  const count = clampCount(settings.count);
  const custom = (settings.customInstructions || "").trim();
  const profileKey = PROFILES[settings.profile] ? settings.profile : "twitai";

  if (profileKey === "twitai") {
    const styles = Array.from({ length: count }, (_, i) => "Option " + (i + 1));
    const persona = PERSONAS[Math.floor(Math.random() * PERSONAS.length)];
    const styleSeed = Math.random().toString(36).slice(2, 10);
    return [
      TWITAI_INSTRUCTIONS,
      "",
      HUMAN_LIKE_ADDON,
      "",
      settingsDirectives(settings, count),
      custom ? "\nMY EXTRA INSTRUCTIONS (follow these too):\n" + custom : "",
      "",
      markerFormat(id, styles),
      "",
      "THE X POST:",
      '"""',
      tweetText,
      '"""',
      "Write the replies now. Understand what this tweet is actually about before replying. Reply to its real content and topic, whatever that topic is.",
      "Style seed: " + styleSeed,
      "Voice hint: " + persona,
      "Never mention the style seed. Never mention the voice hint."
    ]
      .filter(Boolean)
      .join("\n");
  }

  const profile = PROFILES[profileKey];
  const styles = STYLES.slice(0, count);
  return [
    "You are my reply assistant for X. I will give you one X post. Write " +
      count +
      " different reply options for it, one in each style: " +
      styles.join(", ") +
      ".",
    "",
    "Account: " + profile.label,
    "Rules: " + profile.rules,
    custom ? "My extra instructions: " + custom : "",
    "The Question style must end with a genuine question that invites an answer.",
    "Never repeat the same idea twice. Never mention that you are an AI.",
    "",
    markerFormat(id, styles),
    "",
    "THE X POST:",
    '"""',
    tweetText,
    '"""'
  ]
    .filter(Boolean)
    .join("\n");
}

const SETTING_DEFAULTS = {
  profile: "twitai",
  count: 4,
  minWords: 5,
  maxWords: 16,
  tone: "balanced",
  language: "auto",
  imperfections: "natural",
  emoji: "rarely",
  questions: "sometimes",
  greeting: "auto",
  mentions: "auto",
  hashtags: "never",
  slang: "light",
  creativity: "balanced",
  sentiment: "match",
  personalAngle: "light",
  lengthMix: "mixed",
  avoidRepeat: true,
  bannedWords: "",
  mustInclude: "",
  customInstructions: "",
  lastReplies: [],
  instructionsVersion: 0
};

async function getSettings() {
  const s = await chrome.storage.local.get(SETTING_DEFAULTS);
  // One-time migrations: v1.2 TwitAI instructions become default;
  // v1.3 defaults match the user's own settings screenshot
  // (Replies 4, Min 5, Max 16, Type Balanced, Language Auto detect).
  if (s.instructionsVersion < 3) {
    s.profile = "twitai";
    s.count = 4;
    s.minWords = 5;
    s.maxWords = 16;
    s.tone = "balanced";
    s.language = "auto";
    s.instructionsVersion = 3;
    await chrome.storage.local.set({
      profile: s.profile,
      count: s.count,
      minWords: s.minWords,
      maxWords: s.maxWords,
      tone: s.tone,
      language: s.language,
      instructionsVersion: 3
    });
  }
  return s;
}

async function findOrOpenMuseTab() {
  const tabs = await chrome.tabs.query({ url: "https://muse.ai/*" });
  if (tabs.length > 0) {
    return tabs.find((t) => t.status === "complete") || tabs[0];
  }
  const tab = await chrome.tabs.create({ url: "https://muse.ai/", active: false });
  await waitForTabLoad(tab.id, 30000);
  return tab;
}

function waitForTabLoad(tabId, timeoutMs) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      chrome.tabs.onUpdated.removeListener(listener);
      resolve();
    }, timeoutMs);
    function listener(id, info) {
      if (id === tabId && info.status === "complete") {
        clearTimeout(timer);
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }
    }
    chrome.tabs.onUpdated.addListener(listener);
  });
}

async function sendToMuseTab(tabId, message) {
  try {
    return await chrome.tabs.sendMessage(tabId, message);
  } catch (e) {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ["content-muse.js"]
    });
    await new Promise((r) => setTimeout(r, 400));
    return await chrome.tabs.sendMessage(tabId, message);
  }
}

function failToSource(id, error) {
  const entry = pending.get(id);
  if (!entry) return;
  clearTimeout(entry.timer);
  pending.delete(id);
  chrome.tabs
    .sendMessage(entry.sourceTabId, { type: "REPLIES_ERROR", id, error })
    .catch(() => {});
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "SEND_TO_MUSE") {
    (async () => {
      const id = Math.random().toString(36).slice(2, 8);
      const sourceTabId = sender.tab && sender.tab.id;
      const settings = await getSettings();
      const prompt = buildPrompt(id, msg.text, settings);
      const count = clampCount(settings.count);

      const timer = setTimeout(() => {
        failToSource(
          id,
          "Timed out waiting for Muse. Check the muse.ai tab - it may need login, or the reply is still generating there. You can copy it manually."
        );
      }, 150000);
      pending.set(id, { sourceTabId, timer });

      try {
        const museTab = await findOrOpenMuseTab();
        const ack = await sendToMuseTab(museTab.id, {
          type: "GENERATE_REPLIES",
          id,
          prompt,
          count
        });
        if (ack && ack.ok === false) {
          failToSource(id, ack.error || "Muse tab could not accept the request.");
        }
      } catch (e) {
        failToSource(
          id,
          "Could not reach a muse.ai tab. Open muse.ai in this Chrome, log in, keep that tab open, then try again. (" +
            (e && e.message ? e.message : e) +
            ")"
        );
      }
      sendResponse({ ok: true, id });
    })();
    return true;
  }

  if (msg.type === "REPLIES_RESULT" || msg.type === "REPLIES_ERROR") {
    const entry = pending.get(msg.id);
    if (entry) {
      clearTimeout(entry.timer);
      pending.delete(msg.id);
      chrome.tabs.sendMessage(entry.sourceTabId, msg).catch(() => {});
    }
    // Remember recent replies so the next set does not repeat them.
    if (msg.type === "REPLIES_RESULT" && Array.isArray(msg.replies)) {
      chrome.storage.local.get({ lastReplies: [] }, (s) => {
        const merged = (s.lastReplies || [])
          .concat(msg.replies.map((r) => r.text))
          .slice(-24);
        chrome.storage.local.set({ lastReplies: merged });
      });
    }
    sendResponse({ ok: true });
    return false;
  }

  return false;
});
