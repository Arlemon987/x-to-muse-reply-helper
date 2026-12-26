const DEFAULTS = {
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
  instructionsVersion: 0
};

const TEXT_FIELDS = [
  "profile", "tone", "language", "imperfections", "emoji", "questions",
  "greeting", "mentions", "hashtags", "slang", "creativity", "sentiment",
  "personalAngle", "lengthMix", "bannedWords", "mustInclude"
];
const NUMBER_FIELDS = ["count", "minWords", "maxWords"];
const el = (id) => document.getElementById(id);
const savedEl = el("saved");

const PRESETS = {
  human: {
    count: 4, minWords: 5, maxWords: 16, tone: "balanced", language: "auto",
    imperfections: "natural", emoji: "rarely", questions: "sometimes",
    greeting: "auto", mentions: "auto", hashtags: "never", slang: "light",
    creativity: "balanced", sentiment: "match", personalAngle: "light",
    lengthMix: "mixed", avoidRepeat: true
  },
  ct: {
    count: 4, minWords: 4, maxWords: 14, tone: "humor", language: "auto",
    imperfections: "raw", emoji: "sometimes", questions: "sometimes",
    greeting: "auto", mentions: "auto", hashtags: "never", slang: "ct",
    creativity: "bold", sentiment: "match", personalAngle: "light",
    lengthMix: "mixed", avoidRepeat: true
  },
  professional: {
    count: 4, minWords: 10, maxWords: 18, tone: "analytical", language: "auto",
    imperfections: "light", emoji: "never", questions: "sometimes",
    greeting: "auto", mentions: "always_at", hashtags: "never", slang: "none",
    creativity: "safe", sentiment: "neutral", personalAngle: "none",
    lengthMix: "uniform", avoidRepeat: true
  },
  questions: {
    count: 4, minWords: 6, maxWords: 16, tone: "casual", language: "auto",
    imperfections: "natural", emoji: "rarely", questions: "always_one",
    greeting: "auto", mentions: "auto", hashtags: "never", slang: "light",
    creativity: "balanced", sentiment: "match", personalAngle: "light",
    lengthMix: "mixed", avoidRepeat: true
  },
  friend: {
    count: 4, minWords: 5, maxWords: 15, tone: "supportive", language: "auto",
    imperfections: "natural", emoji: "sometimes", questions: "sometimes",
    greeting: "always", mentions: "auto", hashtags: "never", slang: "light",
    creativity: "balanced", sentiment: "positive", personalAngle: "light",
    lengthMix: "mixed", avoidRepeat: true
  }
};

function applyToForm(s) {
  TEXT_FIELDS.forEach((f) => { el(f).value = s[f]; });
  NUMBER_FIELDS.forEach((f) => { el(f).value = String(s[f]); });
  el("avoidRepeat").checked = !!s.avoidRepeat;
  el("custom").value = s.customInstructions || "";
}

function readForm() {
  const s = { instructionsVersion: 3 };
  TEXT_FIELDS.forEach((f) => { s[f] = el(f).value; });
  NUMBER_FIELDS.forEach((f) => {
    let v = parseInt(el(f).value, 10);
    if (!Number.isFinite(v)) v = DEFAULTS[f];
    s[f] = f === "count"
      ? Math.max(3, Math.min(6, v))
      : Math.max(3, Math.min(40, v));
  });
  if (s.maxWords < s.minWords) s.maxWords = s.minWords;
  s.avoidRepeat = el("avoidRepeat").checked;
  s.customInstructions = el("custom").value;
  return s;
}

function save() {
  chrome.storage.local.set(readForm(), () => {
    savedEl.textContent = "Saved ✓";
    setTimeout(() => (savedEl.textContent = ""), 1400);
  });
}

chrome.storage.local.get(DEFAULTS, (s) => {
  if (s.instructionsVersion < 3) {
    Object.assign(s, {
      profile: "twitai", count: 4, minWords: 5, maxWords: 16,
      tone: "balanced", language: "auto", instructionsVersion: 3
    });
    chrome.storage.local.set(s);
  }
  applyToForm(s);
});

[...TEXT_FIELDS, ...NUMBER_FIELDS, "custom"].forEach((f) => {
  el(f).addEventListener("change", () => { el("preset").value = "custom"; save(); });
  el(f).addEventListener("input", () => { el("preset").value = "custom"; save(); });
});
el("avoidRepeat").addEventListener("change", () => {
  el("preset").value = "custom";
  save();
});

el("preset").addEventListener("change", () => {
  const preset = PRESETS[el("preset").value];
  if (!preset) return;
  const current = readForm();
  applyToForm({ ...current, ...preset });
  save();
});

el("openClaude").addEventListener("click", async () => {
  const tabs = await chrome.tabs.query({ url: "https://muse.ai/*" });
  if (tabs.length > 0) {
    await chrome.tabs.update(tabs[0].id, { active: true });
    if (tabs[0].windowId) await chrome.windows.update(tabs[0].windowId, { focused: true });
  } else {
    await chrome.tabs.create({ url: "https://muse.ai/" });
  }
  window.close();
});
