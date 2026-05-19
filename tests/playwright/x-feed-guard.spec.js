const path = require("path");
const { test, expect } = require("@playwright/test");

const contentScriptPath = path.resolve(__dirname, "../../src/content.js");
const fixturePath = path.resolve(__dirname, "../fixtures/playwright-suspicious-feed.html");
const fixtureUrl = `file://${fixturePath}`;

function buildStorage(settings) {
  return JSON.stringify(settings);
}

async function stubChrome(page, initialSettings) {
  await page.addInitScript(({ settings }) => {
    const storage = JSON.parse(settings);
    const changeListeners = [];
    const messageListeners = [];

    window.chrome = {
      storage: {
        local: {
          async get(defaults) {
            return { ...defaults, ...storage };
          },
          async set(payload) {
            Object.assign(storage, payload);
            for (const listener of changeListeners) {
              listener(payload, "local");
            }
          }
        },
        onChanged: {
          addListener(listener) {
            changeListeners.push(listener);
          }
        }
      },
      runtime: {
        onMessage: {
          addListener(listener) {
            messageListeners.push(listener);
          }
        }
      }
    };

    window.__xfgTest = {
      getStorage() {
        return JSON.parse(JSON.stringify(storage));
      },
      async sendMessage(message) {
        const responses = [];

        for (const listener of messageListeners) {
          const result = listener(message, {}, (response) => responses.push(response));
          if (result && typeof result.then === "function") {
            await result;
          }
        }

        await new Promise((resolve) => window.setTimeout(resolve, 50));
        return responses[0] || null;
      }
    };
  }, { settings: buildStorage(initialSettings) });
}

test.describe("x-feed-guard content script", () => {
  test("hides suspicious feed items in Chromium", async ({ page }) => {
    await stubChrome(page, {
      enabled: true,
      autoHide: true,
      autoBlock: false,
      minScore: 2,
      exactHandles: ["onlyfans", "fansly"],
      usernameFragments: ["porn", "nsfw", "onlyfans", "fansly", "福利视频"],
      contentKeywords: ["telegram", "t.me", "福利", "私信", "成人视频", "🔞"],
      domainKeywords: ["t.me", "linktr.ee"],
      blockedHandles: []
    });

    await page.goto(fixtureUrl);
    await page.addScriptTag({ path: contentScriptPath });

    await expect(page.locator("#safe-post")).not.toHaveClass(/xfg-hidden/);
    await expect(page.locator("#suspicious-post")).toHaveClass(/xfg-hidden/);
    await expect(page.locator("#suspicious-user-cell")).toHaveClass(/xfg-hidden/);
    await expect(page.locator("#block-target")).toHaveClass(/xfg-hidden/);
    await expect(page.locator(".xfg-placeholder")).toHaveCount(3);
  });

  test("triggers the best-effort block flow in Chromium", async ({ page }) => {
    await stubChrome(page, {
      enabled: true,
      autoHide: true,
      autoBlock: true,
      minScore: 2,
      exactHandles: ["nsfw_seller"],
      usernameFragments: ["nsfw"],
      contentKeywords: ["telegram", "福利", "🔞"],
      domainKeywords: ["t.me"],
      blockedHandles: []
    });

    await page.goto(fixtureUrl);
    await page.addScriptTag({ path: contentScriptPath });

    await expect.poll(async () => {
      return page.locator("body").getAttribute("data-blocked-handle");
    }).toBe("nsfw_seller");

    await expect.poll(async () => {
      const storage = await page.evaluate(() => window.__xfgTest.getStorage());
      return storage.blockedHandles;
    }).toContain("nsfw_seller");

    const storage = await page.evaluate(() => window.__xfgTest.getStorage());
    expect(storage.blockedHandles).toContain("nsfw_seller");
    await expect(page.locator("#block-target")).toHaveClass(/xfg-hidden/);
  });
});
