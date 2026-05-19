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

function textToList(value) {
  return value
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);
}

function listToText(values) {
  return values.join("\n");
}

function setStatus(message) {
  document.getElementById("status").textContent = message;
}

async function refreshActiveTab() {
  const tabs = await chrome.tabs.query({});

  for (const tab of tabs) {
    if (!tab.id || !tab.url || (!tab.url.startsWith("https://x.com/") && !tab.url.startsWith("https://twitter.com/"))) {
      continue;
    }

    try {
      await chrome.tabs.sendMessage(tab.id, { type: "xfg:refresh" });
    } catch (_error) {
    }
  }
}

async function loadForm() {
  const stored = await chrome.storage.local.get(DEFAULT_SETTINGS);
  document.getElementById("enabled").checked = Boolean(stored.enabled);
  document.getElementById("autoHide").checked = Boolean(stored.autoHide);
  document.getElementById("autoBlock").checked = Boolean(stored.autoBlock);
  document.getElementById("minScore").value = String(stored.minScore);
  document.getElementById("exactHandles").value = listToText(stored.exactHandles);
  document.getElementById("usernameFragments").value = listToText(stored.usernameFragments);
  document.getElementById("contentKeywords").value = listToText(stored.contentKeywords);
  document.getElementById("domainKeywords").value = listToText(stored.domainKeywords);
  document.getElementById("blockedHandles").value = listToText(stored.blockedHandles);
}

async function saveForm() {
  const payload = {
    enabled: document.getElementById("enabled").checked,
    autoHide: document.getElementById("autoHide").checked,
    autoBlock: document.getElementById("autoBlock").checked,
    minScore: Number(document.getElementById("minScore").value) || DEFAULT_SETTINGS.minScore,
    exactHandles: textToList(document.getElementById("exactHandles").value),
    usernameFragments: textToList(document.getElementById("usernameFragments").value),
    contentKeywords: textToList(document.getElementById("contentKeywords").value),
    domainKeywords: textToList(document.getElementById("domainKeywords").value),
    blockedHandles: textToList(document.getElementById("blockedHandles").value)
  };

  await chrome.storage.local.set(payload);
  await refreshActiveTab();
  setStatus("Rules saved.");
}

async function resetDefaults() {
  await chrome.storage.local.set(DEFAULT_SETTINGS);
  await loadForm();
  await refreshActiveTab();
  setStatus("Defaults restored.");
}

document.getElementById("save").addEventListener("click", () => {
  void saveForm();
});

document.getElementById("reset").addEventListener("click", () => {
  void resetDefaults();
});

void loadForm();
