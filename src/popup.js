const DEFAULT_SETTINGS = {
  enabled: true,
  autoHide: true,
  autoBlock: false
};

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({
    active: true,
    currentWindow: true
  });
  return tab;
}

async function sendToActiveTab(message) {
  const tab = await getActiveTab();

  if (!tab?.id) {
    return null;
  }

  try {
    return await chrome.tabs.sendMessage(tab.id, message);
  } catch (_error) {
    return null;
  }
}

async function notifyActiveTab() {
  await sendToActiveTab({ type: "xfg:refresh" });
}

async function refreshPageState() {
  const hiddenCountEl = document.getElementById("hiddenCount");
  const blockedCountEl = document.getElementById("blockedCount");
  const response = await sendToActiveTab({ type: "xfg:get-state" });

  hiddenCountEl.textContent = String(response?.hiddenCount || 0);
  blockedCountEl.textContent = String(response?.blockedCount || 0);
}

async function loadControls() {
  const stored = await chrome.storage.local.get(DEFAULT_SETTINGS);
  document.getElementById("enabled").checked = Boolean(stored.enabled);
  document.getElementById("autoHide").checked = Boolean(stored.autoHide);
  document.getElementById("autoBlock").checked = Boolean(stored.autoBlock);
  await refreshPageState();
}

async function saveToggle(event) {
  const { id, checked } = event.target;
  await chrome.storage.local.set({ [id]: checked });
  document.getElementById("status").textContent = "Saved.";
  await notifyActiveTab();
  await refreshPageState();
}

async function blockVisibleSuspects() {
  document.getElementById("status").textContent = "Blocking suspicious visible accounts...";
  const response = await sendToActiveTab({ type: "xfg:block-visible" });
  document.getElementById("status").textContent = response?.ok ? "Block flow triggered." : "Could not trigger block flow on this tab.";
  await refreshPageState();
}

document.getElementById("enabled").addEventListener("change", saveToggle);
document.getElementById("autoHide").addEventListener("change", saveToggle);
document.getElementById("autoBlock").addEventListener("change", saveToggle);
document.getElementById("blockVisible").addEventListener("click", () => {
  void blockVisibleSuspects();
});
document.getElementById("openOptions").addEventListener("click", () => {
  void chrome.runtime.openOptionsPage();
});

void loadControls();
