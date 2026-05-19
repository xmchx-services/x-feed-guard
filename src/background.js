const DEFAULT_SETTINGS = {
  enabled: true,
  autoHide: true,
  autoBlock: false,
  minScore: 2,
  exactHandles: [
    "onlyfans",
    "fansly"
  ],
  usernameFragments: [
    "porn",
    "nsfw",
    "onlyfans",
    "fansly",
    "leak",
    "nude",
    "escort",
    "福利视频"
  ],
  contentKeywords: [
    "onlyfans",
    "fansly",
    "telegram",
    "t.me",
    "福利",
    "私信",
    "看片",
    "成人视频",
    "裸聊",
    "约炮",
    "买片",
    "免费资源",
    "🔞",
    "🍑",
    "💦"
  ],
  domainKeywords: [
    "onlyfans.com",
    "fansly.com",
    "linktr.ee",
    "beacons.ai",
    "t.me",
    "telegram.me",
    "telegra.ph"
  ],
  blockedHandles: []
};

async function ensureDefaults() {
  const current = await chrome.storage.local.get(DEFAULT_SETTINGS);
  const merged = { ...DEFAULT_SETTINGS, ...current };
  await chrome.storage.local.set(merged);
}

chrome.runtime.onInstalled.addListener(() => {
  void ensureDefaults();
});
