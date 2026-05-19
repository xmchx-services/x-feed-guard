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

const STATE = {
  settings: { ...DEFAULT_SETTINGS },
  observer: null,
  pendingBlocks: new Set(),
  successfulBlocks: new Set(),
  blockInFlight: false
};

function normalizeText(text) {
  return (text || "").toLowerCase().replace(/\s+/g, " ").trim();
}

function uniqueNormalized(values) {
  return [...new Set((values || []).map((value) => normalizeText(value)).filter(Boolean))];
}

function sleep(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

async function loadSettings() {
  const stored = await chrome.storage.local.get(DEFAULT_SETTINGS);
  STATE.settings = {
    ...DEFAULT_SETTINGS,
    ...stored,
    exactHandles: uniqueNormalized(stored.exactHandles || DEFAULT_SETTINGS.exactHandles),
    usernameFragments: uniqueNormalized(stored.usernameFragments || DEFAULT_SETTINGS.usernameFragments),
    contentKeywords: uniqueNormalized(stored.contentKeywords || DEFAULT_SETTINGS.contentKeywords),
    domainKeywords: uniqueNormalized(stored.domainKeywords || DEFAULT_SETTINGS.domainKeywords),
    blockedHandles: uniqueNormalized(stored.blockedHandles || DEFAULT_SETTINGS.blockedHandles)
  };
  STATE.successfulBlocks = new Set(STATE.settings.blockedHandles);
  return STATE.settings;
}

function extractHandles(text) {
  const handles = new Set();

  for (const match of text.matchAll(/@([a-zA-Z0-9_]{2,20})/g)) {
    handles.add(match[1].toLowerCase());
  }

  return [...handles];
}

function extractProfileHandle(node) {
  const anchors = node.querySelectorAll("a[href]");

  for (const anchor of anchors) {
    const href = anchor.getAttribute("href") || "";
    const match = href.match(/^\/([a-zA-Z0-9_]{2,20})(?:$|[/?#])/);

    if (!match) {
      continue;
    }

    const handle = match[1].toLowerCase();

    if ([
      "home",
      "explore",
      "notifications",
      "messages",
      "compose",
      "i",
      "search",
      "settings"
    ].includes(handle)) {
      continue;
    }

    return handle;
  }

  return null;
}

function evaluateNode(node, settings) {
  const text = node.innerText || node.textContent || "";
  const normalized = normalizeText(text);

  if (!normalized) {
    return null;
  }

  const handles = new Set(extractHandles(text));
  const profileHandle = extractProfileHandle(node);

  if (profileHandle) {
    handles.add(profileHandle);
  }

  const reasons = [];
  let score = 0;

  for (const handle of handles) {
    if (settings.exactHandles.includes(handle) || settings.blockedHandles.includes(handle)) {
      reasons.push(`exact handle @${handle}`);
      score += 100;
    }
  }

  for (const fragment of settings.usernameFragments) {
    if ([...handles].some((handle) => handle.includes(fragment))) {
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
    reasons: [...new Set(reasons)].slice(0, 3),
    handle: profileHandle || [...handles][0] || null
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

    .xfg-pending {
      opacity: 0.42 !important;
      transition: opacity 120ms ease;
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

function ensurePlaceholder(node, evaluation, statusText = "hidden") {
  const id = node.dataset.xfgId || `xfg-${crypto.randomUUID()}`;
  node.dataset.xfgId = id;

  let placeholder = document.querySelector(`.xfg-placeholder[data-xfg-for="${id}"]`);

  if (!placeholder) {
    placeholder = document.createElement("div");
    placeholder.className = "xfg-placeholder";
    placeholder.dataset.xfgFor = id;
    node.insertAdjacentElement("beforebegin", placeholder);
  }

  const handleText = evaluation.handle ? ` @${evaluation.handle}` : "";
  placeholder.textContent = `X Feed Guard ${statusText} a suspicious card${handleText}. Reasons: ${evaluation.reasons.join(", ")}.`;
}

function setPendingNode(node, evaluation) {
  node.classList.add("xfg-pending");
  ensurePlaceholder(node, evaluation, "is reviewing");
}

function hideNode(node, evaluation, settings, statusText = "hidden") {
  if (node.dataset.xfgState === "hidden") {
    return;
  }

  node.dataset.xfgState = "hidden";
  node.classList.remove("xfg-pending");

  if (settings.autoHide) {
    node.classList.add("xfg-hidden");
  }

  ensurePlaceholder(node, evaluation, statusText);
}

function getSuspiciousNodes() {
  return [...document.querySelectorAll("[data-xfg-processed='1'][data-xfg-handle]")];
}

function findMenuButtonForNode(node) {
  return node.querySelector(
    "[data-testid='caret'], button[aria-label='More'], button[aria-label='更多'], button[aria-label='More menu items']"
  );
}

function isVisible(node) {
  if (!(node instanceof HTMLElement)) {
    return false;
  }

  const rect = node.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function textMatchesBlockAction(text, handle) {
  const normalized = normalizeText(text);

  if (!normalized) {
    return false;
  }

  if (normalized.includes("block") || normalized.includes("屏蔽")) {
    return !handle || normalized.includes(handle);
  }

  return false;
}

async function waitForPredicate(predicate, timeoutMs = 4000) {
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeoutMs) {
    const result = predicate();

    if (result) {
      return result;
    }

    await sleep(100);
  }

  return null;
}

async function persistBlockedHandle(handle) {
  const current = await chrome.storage.local.get({ blockedHandles: [] });
  const blockedHandles = uniqueNormalized([...(current.blockedHandles || []), handle]);
  await chrome.storage.local.set({ blockedHandles });
  STATE.successfulBlocks = new Set(blockedHandles);
}

async function clickNativeBlock(node, handle) {
  const menuButton = findMenuButtonForNode(node);

  if (!menuButton) {
    return { ok: false, reason: "menu button not found" };
  }

  menuButton.click();

  const blockItem = await waitForPredicate(() => {
    const candidates = [
      ...document.querySelectorAll("[role='menuitem']"),
      ...document.querySelectorAll("[data-testid='Dropdown'] [tabindex='0']"),
      ...document.querySelectorAll("[data-testid='Dropdown'] div")
    ];

    return candidates.find((candidate) => textMatchesBlockAction(candidate.textContent || "", handle)) || null;
  });

  if (!blockItem) {
    return { ok: false, reason: "block menu item not found" };
  }

  blockItem.click();

  const confirmButton = await waitForPredicate(() => {
    const candidates = [
      document.querySelector("[data-testid='confirmationSheetConfirm']"),
      ...document.querySelectorAll("button"),
      ...document.querySelectorAll("[role='button']")
    ];

    return candidates.find((candidate) => textMatchesBlockAction(candidate.textContent || "", handle)) || null;
  });

  if (!confirmButton) {
    return { ok: false, reason: "block confirm button not found" };
  }

  confirmButton.click();
  await sleep(500);

  return { ok: true };
}

async function blockHandleFromNode(node, evaluation) {
  const handle = evaluation.handle;

  if (!handle) {
    return { ok: false, reason: "handle not found" };
  }

  if (STATE.successfulBlocks.has(handle)) {
    hideNode(node, evaluation, STATE.settings, "confirmed and hidden");
    return { ok: true, skipped: true };
  }

  const result = await clickNativeBlock(node, handle);

  if (result.ok) {
    await persistBlockedHandle(handle);
    hideNode(node, evaluation, STATE.settings, "blocked and hidden");
    return { ok: true };
  }

  hideNode(node, evaluation, STATE.settings, "flagged and hidden");
  return result;
}

async function drainBlockQueue() {
  if (STATE.blockInFlight || STATE.pendingBlocks.size === 0) {
    return;
  }

  STATE.blockInFlight = true;

  try {
    while (STATE.pendingBlocks.size > 0) {
      const handle = STATE.pendingBlocks.values().next().value;
      STATE.pendingBlocks.delete(handle);

      const node = document.querySelector(`[data-xfg-handle="${handle}"]`);

      if (!node || !(node instanceof HTMLElement) || !isVisible(node)) {
        continue;
      }

      const evaluation = {
        handle,
        reasons: (node.dataset.xfgReasons || "").split("|").filter(Boolean),
        score: Number(node.dataset.xfgScore || "0")
      };

      await blockHandleFromNode(node, evaluation);
      await sleep(800);
    }
  } finally {
    STATE.blockInFlight = false;
  }
}

function queueBlock(node, evaluation) {
  if (!evaluation.handle) {
    hideNode(node, evaluation, STATE.settings, "flagged and hidden");
    return;
  }

  node.dataset.xfgHandle = evaluation.handle;
  node.dataset.xfgReasons = evaluation.reasons.join("|");
  node.dataset.xfgScore = String(evaluation.score);

  if (STATE.pendingBlocks.has(evaluation.handle) || STATE.successfulBlocks.has(evaluation.handle)) {
    hideNode(node, evaluation, STATE.settings, "blocked and hidden");
    return;
  }

  setPendingNode(node, evaluation);
  STATE.pendingBlocks.add(evaluation.handle);
  void drainBlockQueue();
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

  if (!evaluation) {
    return;
  }

  node.dataset.xfgScore = String(evaluation.score);
  node.dataset.xfgReasons = evaluation.reasons.join("|");

  if (evaluation.handle) {
    node.dataset.xfgHandle = evaluation.handle;
  }

  if (STATE.settings.autoBlock && evaluation.handle) {
    queueBlock(node, evaluation);
    return;
  }

  hideNode(node, evaluation, STATE.settings, "flagged and hidden");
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
  for (const node of document.querySelectorAll(".xfg-hidden, .xfg-pending")) {
    node.classList.remove("xfg-hidden", "xfg-pending");
  }

  for (const node of document.querySelectorAll(".xfg-placeholder")) {
    node.remove();
  }

  for (const node of document.querySelectorAll("[data-xfg-processed], [data-xfg-state], [data-xfg-id], [data-xfg-handle], [data-xfg-score], [data-xfg-reasons]")) {
    delete node.dataset.xfgProcessed;
    delete node.dataset.xfgState;
    delete node.dataset.xfgId;
    delete node.dataset.xfgHandle;
    delete node.dataset.xfgScore;
    delete node.dataset.xfgReasons;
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

async function blockVisibleSuspiciousNodes() {
  const suspiciousNodes = getSuspiciousNodes();

  for (const node of suspiciousNodes) {
    const handle = node.dataset.xfgHandle || "";
    const reasons = (node.dataset.xfgReasons || "").split("|").filter(Boolean);
    const score = Number(node.dataset.xfgScore || "0");

    if (!handle || STATE.successfulBlocks.has(handle) || STATE.pendingBlocks.has(handle)) {
      continue;
    }

    queueBlock(node, { handle, reasons, score });
  }

  await drainBlockQueue();

  return {
    ok: true,
    queued: suspiciousNodes.length
  };
}

async function refresh() {
  await loadSettings();
  STATE.pendingBlocks.clear();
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

  if (message?.type === "xfg:block-visible") {
    void blockVisibleSuspiciousNodes().then((result) => sendResponse(result));
    return true;
  }

  if (message?.type === "xfg:get-state") {
    sendResponse({
      ok: true,
      enabled: STATE.settings.enabled,
      hiddenCount: document.querySelectorAll(".xfg-placeholder").length,
      pendingBlockCount: STATE.pendingBlocks.size,
      blockedCount: STATE.successfulBlocks.size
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
