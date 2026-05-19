const DEFAULT_SETTINGS = {
  enabled: true,
  autoHide: true,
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
  ]
};

const STATE = {
  settings: { ...DEFAULT_SETTINGS },
  observer: null
};

function normalizeText(text) {
  return (text || "").toLowerCase().replace(/\s+/g, " ").trim();
}

function uniqueNormalized(values) {
  return [...new Set((values || []).map((value) => normalizeText(value)).filter(Boolean))];
}

async function loadSettings() {
  const stored = await chrome.storage.local.get(DEFAULT_SETTINGS);
  STATE.settings = {
    ...DEFAULT_SETTINGS,
    ...stored,
    exactHandles: uniqueNormalized(stored.exactHandles || DEFAULT_SETTINGS.exactHandles),
    usernameFragments: uniqueNormalized(stored.usernameFragments || DEFAULT_SETTINGS.usernameFragments),
    contentKeywords: uniqueNormalized(stored.contentKeywords || DEFAULT_SETTINGS.contentKeywords),
    domainKeywords: uniqueNormalized(stored.domainKeywords || DEFAULT_SETTINGS.domainKeywords)
  };
  return STATE.settings;
}

function extractHandles(text) {
  const handles = new Set();

  for (const match of text.matchAll(/@([a-zA-Z0-9_]{2,20})/g)) {
    handles.add(match[1].toLowerCase());
  }

  return [...handles];
}

function evaluateNode(node, settings) {
  const text = node.innerText || node.textContent || "";
  const normalized = normalizeText(text);

  if (!normalized) {
    return null;
  }

  const handles = extractHandles(text);
  const reasons = [];
  let score = 0;

  for (const handle of handles) {
    if (settings.exactHandles.includes(handle)) {
      reasons.push(`exact handle @${handle}`);
      score += 100;
    }
  }

  for (const fragment of settings.usernameFragments) {
    if (handles.some((handle) => handle.includes(fragment))) {
      reasons.push(`username fragment "${fragment}"`);
      score += 2;
    }
  }

  for (const keyword of settings.contentKeywords) {
    if (normalized.includes(keyword)) {
      reasons.push(`content keyword "${keyword}"`);
      score += 1;
    }
  }

  for (const domain of settings.domainKeywords) {
    if (normalized.includes(domain)) {
      reasons.push(`promotion domain "${domain}"`);
      score += 2;
    }
  }

  if (score < settings.minScore) {
    return null;
  }

  return {
    score,
    reasons: [...new Set(reasons)].slice(0, 3)
  };
}

function ensureStyle() {
  if (document.getElementById("xfg-style")) {
    return;
  }

  const style = document.createElement("style");
  style.id = "xfg-style";
  style.textContent = `
    .xfg-hidden {
      display: none !important;
    }

    .xfg-placeholder {
      margin: 12px 0;
      padding: 12px 14px;
      border: 1px solid rgba(220, 38, 38, 0.25);
      border-radius: 12px;
      background: rgba(220, 38, 38, 0.08);
      color: rgb(153, 27, 27);
      font: 13px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }
  `;

  document.documentElement.appendChild(style);
}

function ensurePlaceholder(node, evaluation) {
  if (node.dataset.xfgId && document.querySelector(`.xfg-placeholder[data-xfg-for="${node.dataset.xfgId}"]`)) {
    return;
  }

  const id = node.dataset.xfgId || `xfg-${crypto.randomUUID()}`;
  node.dataset.xfgId = id;

  const placeholder = document.createElement("div");
  placeholder.className = "xfg-placeholder";
  placeholder.dataset.xfgFor = id;
  placeholder.textContent = `X Feed Guard hidden a suspicious card. Reasons: ${evaluation.reasons.join(", ")}.`;

  node.insertAdjacentElement("beforebegin", placeholder);
}

function hideNode(node, evaluation, settings) {
  if (node.dataset.xfgState === "hidden") {
    return;
  }

  node.dataset.xfgProcessed = "1";
  node.dataset.xfgState = "hidden";

  if (settings.autoHide) {
    node.classList.add("xfg-hidden");
    ensurePlaceholder(node, evaluation);
  }
}

function processNode(node) {
  if (!(node instanceof HTMLElement)) {
    return;
  }

  if (node.dataset.xfgProcessed === "1" || node.classList.contains("xfg-placeholder")) {
    return;
  }

  const evaluation = evaluateNode(node, STATE.settings);
  node.dataset.xfgProcessed = "1";

  if (evaluation) {
    hideNode(node, evaluation, STATE.settings);
  }
}

function getCandidateNodes(root) {
  const selectors = [
    "article",
    "[data-testid='UserCell']",
    "[data-testid='cellInnerDiv']"
  ];

  const nodes = new Set();

  if (root instanceof HTMLElement && typeof root.matches === "function") {
    for (const selector of selectors) {
      if (root.matches(selector)) {
        nodes.add(root);
      }
    }
  }

  if (root && typeof root.querySelectorAll === "function") {
    for (const selector of selectors) {
      for (const node of root.querySelectorAll(selector)) {
        nodes.add(node);
      }
    }
  }

  return [...nodes];
}

function scan(root = document) {
  if (!STATE.settings.enabled) {
    return;
  }

  for (const node of getCandidateNodes(root)) {
    processNode(node);
  }
}

function clearPreviousMarks() {
  for (const node of document.querySelectorAll(".xfg-hidden")) {
    node.classList.remove("xfg-hidden");
  }

  for (const node of document.querySelectorAll(".xfg-placeholder")) {
    node.remove();
  }

  for (const node of document.querySelectorAll("[data-xfg-processed], [data-xfg-state], [data-xfg-id]")) {
    delete node.dataset.xfgProcessed;
    delete node.dataset.xfgState;
    delete node.dataset.xfgId;
  }
}

function startObserver() {
  if (STATE.observer) {
    return;
  }

  STATE.observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (node instanceof HTMLElement) {
          scan(node);
        }
      }
    }
  });

  STATE.observer.observe(document.body, {
    childList: true,
    subtree: true
  });
}

async function refresh() {
  await loadSettings();
  ensureStyle();
  clearPreviousMarks();
  scan(document);
}

chrome.storage.onChanged.addListener((_changes, areaName) => {
  if (areaName !== "local") {
    return;
  }

  void refresh();
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "xfg:refresh") {
    void refresh().then(() => sendResponse({ ok: true }));
    return true;
  }

  if (message?.type === "xfg:get-state") {
    sendResponse({
      ok: true,
      enabled: STATE.settings.enabled,
      hiddenCount: document.querySelectorAll(".xfg-placeholder").length
    });
  }

  return false;
});

async function init() {
  await loadSettings();
  ensureStyle();
  scan(document);
  startObserver();
}

void init();
