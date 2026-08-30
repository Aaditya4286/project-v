// Background Service Worker for Vishwa AI (Project V)

const DEFAULT_CANDIDATE_URLS = [
  "https://vishwa-ai-backend.onrender.com",
  "http://localhost:8000",
  "http://127.0.0.1:8000"
];

let preferredBaseUrl = DEFAULT_CANDIDATE_URLS[0];

// Resolves current list of candidate backend URLs (local dev server checked first for instant response if running)
async function getCandidateUrls() {
  try {
    const data = await chrome.storage.local.get(["vishwa_backend_url", "custom_backend_url"]);
    const customUrl = (data.vishwa_backend_url || data.custom_backend_url || "").trim().replace(/\/$/, "");
    if (customUrl) {
      return [customUrl, ...DEFAULT_CANDIDATE_URLS.filter(u => u !== customUrl)];
    }
  } catch (e) {}

  // Fast check: if local server is active, prefer it for zero network latency (~2s response time)
  try {
    const controller = new AbortController();
    const tId = setTimeout(() => controller.abort(), 400);
    const localRes = await fetch("http://127.0.0.1:8000/", { signal: controller.signal, cache: "no-store" });
    clearTimeout(tId);
    if (localRes.ok) {
      return ["http://127.0.0.1:8000", "http://localhost:8000", "https://vishwa-ai-backend.onrender.com"];
    }
  } catch (e) {}

  return DEFAULT_CANDIDATE_URLS;
}

// Setup Chrome Alarms to keep the service worker responsive and prevent premature MV3 termination
function setupKeepAlive() {
  try {
    chrome.alarms.get("vishwa_keep_alive", (existingAlarm) => {
      if (!existingAlarm) {
        chrome.alarms.create("vishwa_keep_alive", { periodInMinutes: 0.35 });
      }
    });
  } catch (e) {
    console.warn("Vishwa AI: Could not create keep-alive alarm:", e);
  }
}

chrome.runtime.onInstalled.addListener(async (details) => {
  setupKeepAlive();
  try {
    if (chrome.runtime.setUninstallURL) {
      chrome.runtime.setUninstallURL("https://vishwa-ai-backend.onrender.com/uninstall-feedback");
    }

    let { vishwa_install_id } = await chrome.storage.local.get("vishwa_install_id");
    if (!vishwa_install_id) {
      vishwa_install_id = "vishwa_" + Math.random().toString(36).substring(2, 10) + "_" + Date.now();
      await chrome.storage.local.set({ vishwa_install_id });
    }

    fetch(`${preferredBaseUrl}/api/track-event`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event_type: details.reason === "install" ? "install" : "update",
        install_id: vishwa_install_id,
        platform: navigator.userAgentData?.platform || navigator.platform || "Desktop",
        timestamp: Date.now() / 1000
      })
    }).catch(() => {});
  } catch (e) {
    console.warn("Vishwa AI: Could not register install telemetry:", e);
  }
});

chrome.runtime.onStartup.addListener(() => {
  setupKeepAlive();
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm && alarm.name === "vishwa_keep_alive") {
    // Keep-alive heartbeat: ping preferred backend silently
    fetch(`${preferredBaseUrl}/`, { method: "GET", cache: "no-store" }).catch(() => {});
  }
});

// Helper to check backend connectivity across candidate URLs
async function checkBackendStatus() {
  const candidateUrls = await getCandidateUrls();
  const urlsToTry = [
    preferredBaseUrl,
    ...candidateUrls.filter(url => url !== preferredBaseUrl)
  ];

  for (const baseUrl of urlsToTry) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);

      const res = await fetch(`${baseUrl}/`, {
        method: "GET",
        signal: controller.signal,
        cache: "no-store"
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        const data = await res.json();
        preferredBaseUrl = baseUrl;
        return { online: true, data, baseUrl };
      }
    } catch (e) {
      // Continue to next candidate URL
    }
  }

  return {
    online: false,
    error: `Backend offline. Ensure backend is running or configure remote URL in extension.`
  };
}

// Helper to update action badge with score color
function updateTabBadge(tabId, score, trustLevel) {
  try {
    if (typeof chrome === "undefined" || !chrome.action) return;
    if (score !== undefined && score !== null) {
      const scoreStr = String(score);
      const level = (trustLevel || (score >= 75 ? "Safe" : (score >= 60 ? "Caution" : "Risky"))).toLowerCase();
      let color = "#10b981"; // Green
      if (level === "caution") color = "#f59e0b"; // Orange
      if (level === "risky") color = "#ef4444"; // Red

      if (tabId) {
        chrome.action.setBadgeText({ tabId, text: scoreStr });
        chrome.action.setBadgeBackgroundColor({ tabId, color });
      } else {
        chrome.action.setBadgeText({ text: scoreStr });
        chrome.action.setBadgeBackgroundColor({ color });
      }
    }
  } catch (e) {
    console.warn("Vishwa AI: Could not update badge:", e);
  }
}

// Helper to execute analysis with multi-endpoint fallback & local caching
async function analyzeProduct(productData, tabId = null) {
  const cacheKey = `vishwa_cache_${(productData?.url || "").split("?")[0]}`;
  
  // 1. Check local Chrome Storage Cache (1 hour expiration)
  try {
    const cached = await chrome.storage.local.get(cacheKey);
    if (cached && cached[cacheKey]) {
      const item = cached[cacheKey];
      if (Date.now() - item.timestamp < 3600000) {
        console.log("Vishwa AI: Instant client cache hit!");
        updateTabBadge(tabId, item.result?.score, item.result?.trust_level);
        return { success: true, result: item.result };
      }
    }
  } catch (e) {}

  const candidateUrls = await getCandidateUrls();
  const urlsToTry = [
    preferredBaseUrl,
    ...candidateUrls.filter(url => url !== preferredBaseUrl)
  ];

  let lastErrorMessage = "";

  for (const baseUrl of urlsToTry) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 45000);

      const response = await fetch(`${baseUrl}/api/analyze-product`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(productData),
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      if (!response.ok) {
        const errText = await response.text();
        let message = `Backend Error ${response.status}`;
        try {
          const parsed = JSON.parse(errText);
          if (parsed.detail) message = parsed.detail;
        } catch (e) {
          if (errText) message = errText;
        }
        return { success: false, error: message };
      }

      const result = await response.json();
      preferredBaseUrl = baseUrl;

      // Cache result locally and update badge
      try {
        await chrome.storage.local.set({
          [cacheKey]: { result, timestamp: Date.now() },
          "vishwa_last_scan": { result, productData, timestamp: Date.now() }
        });
      } catch (e) {}

      updateTabBadge(tabId, result?.score, result?.trust_level);
      return { success: true, result };
    } catch (err) {
      lastErrorMessage = err.name === "AbortError" 
        ? "Analysis request timed out after 45 seconds."
        : (err.message || "Network connection failed");
      console.warn(`Vishwa AI Background: Fetch failed for ${baseUrl}:`, lastErrorMessage);
    }
  }

  return {
    success: false,
    error: `Could not connect to backend server (${lastErrorMessage}). Please ensure the backend is active.`
  };
}

// Helper to programmatically inject content scripts on existing tabs if not already present
async function injectContentScriptIfNeeded(tabId) {
  try {
    if (!chrome.scripting || !tabId) return;
    await chrome.scripting.insertCSS({
      target: { tabId },
      files: ["styles.css"]
    }).catch(() => {});
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ["content.js"]
    });
  } catch (err) {
    console.warn("Vishwa AI: Could not auto-inject content script:", err);
  }
}

// Handle runtime messages from content.js and popup.js
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || !message.action) {
    return false;
  }

  if (message.action === "check_backend_status") {
    checkBackendStatus()
      .then(res => sendResponse(res))
      .catch(err => sendResponse({ online: false, error: err.message }));
    return true; // Keep port open for async response
  }

  if (message.action === "analyze_product") {
    const tabId = sender?.tab?.id || null;
    analyzeProduct(message.data, tabId)
      .then(res => sendResponse(res))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true; // Keep port open for async response
  }

  if (message.action === "update_badge") {
    const tabId = sender?.tab?.id || message.tabId || null;
    updateTabBadge(tabId, message.score, message.trust_level);
    sendResponse({ success: true });
    return false;
  }

  if (message.action === "ensure_tab_injected") {
    const targetTabId = message.tabId || sender?.tab?.id;
    if (targetTabId) {
      injectContentScriptIfNeeded(targetTabId)
        .then(() => sendResponse({ success: true }))
        .catch(err => sendResponse({ success: false, error: err.message }));
      return true;
    }
    sendResponse({ success: false, error: "No tabId provided" });
    return false;
  }

  if (message.action === "report_listing") {
    fetch(`${preferredBaseUrl}/api/report-listing`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(message.data)
    })
      .then(res => res.json())
      .then(data => sendResponse({ success: true, data }))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true; // Keep port open for async response
  }

  if (message.action === "subscribe_price_alert") {
    fetch(`${preferredBaseUrl}/api/price-alert`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(message.data)
    })
      .then(res => res.json())
      .then(data => sendResponse(data))
      .catch(err => sendResponse({ success: false, message: err.message }));
    return true; // Keep port open for async response
  }

  return false;
});

// Run setup immediately on worker execution
setupKeepAlive();
