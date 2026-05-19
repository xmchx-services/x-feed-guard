const DEFAULT_SETTINGS = {
  enabled: true,
  autoHide: true
};

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({
    active: true,
    currentWindow: true
  });
  return tab;
}

async function notifyActiveTab() {
  const tab = await getActiveTab();

  if (!tab?.id) {
    return;
  }

  try {
    await chrome.tabs.sendMessage(tab.id, { type: "xfg:refresh" });
  } catch (_error) {
  }
}

async function refreshPageState() {
  const hiddenCountEl = document.getElementById("hiddenCount");
  const tab = await getActiveTab();

  if (!tab?.id) {
    hiddenCountEl.textContent = "0";
    return;
  }

  try {
    const response = await chrome.tabs.sendMessage(tab.id, { type: "xfg:get-state" });
    hiddenCountEl.textContent = String(response?.hiddenCount || 0);
  } catch (_error) {
    hiddenCountEl.textContent = "0";
  }
}

async function loadControls() {
  const stored = await chrome.storage.local.get(DEFAULT_SETTINGS);
  document.getElementById("enabled").checked = Boolean(stored.enabled);
  document.getElementById("autoHide").checked = Boolean(stored.autoHide);
  await refreshPageState();
}

async function saveToggle(event) {
  const { id, checked } = event.target;
  await chrome.storage.local.set({ [id]: checked });
  document.getElementById("status").textContent = "Saved.";
  await notifyActiveTab();
  await refreshPageState();
}

document.getElementById("enabled").addEventListener("change", saveToggle);
document.getElementById("autoHide").addEventListener("change", saveToggle);
document.getElementById("openOptions").addEventListener("click", () => {
  void chrome.runtime.openOptionsPage();
});

void loadControls();
