document.addEventListener("DOMContentLoaded", () => {
  const statusDot = document.getElementById("backend-status-dot");
  const statusText = document.getElementById("backend-status-text");
  const analyzeBtn = document.getElementById("analyze-btn");
  const resultsPanel = document.getElementById("results-panel");
  const errorPanel = document.getElementById("error-panel");
  const errorMessage = document.getElementById("error-message");

  // Re-map variables matching Buying Confidence Engine schema
  const scoreCircleBadge = document.getElementById("score-circle-badge");
  const actionBadgeText = document.getElementById("action-badge-text");
  const trustExplanationCard = document.getElementById("trust-explanation-card");
  const trustLevelTitle = document.getElementById("trust-level-title");
  const trustExplanation = document.getElementById("trust-explanation");
  const confidenceValue = document.getElementById("confidence-value");
  const explainabilityText = document.getElementById("explainability-text");
  
  const sellerTrustStatus = document.getElementById("seller-trust-status");
  const sellerTrustDetails = document.getElementById("seller-trust-details");
  
  const priceRatingValue = document.getElementById("price-rating-value");
  const priceInsightExplanation = document.getElementById("price-insight-explanation");
  
  const reviewAuthenticityBadge = document.getElementById("review-authenticity-badge");
  const reviewAnalysisExplanation = document.getElementById("review-analysis-explanation");
  
  const communityReportsCount = document.getElementById("community-reports-count");
  const communitySignalsImpact = document.getElementById("community-signals-impact");
  
  const summaryText = document.getElementById("summary-text");
  const alternativesContainer = document.getElementById("alternatives-container");
  const alternativesList = document.getElementById("alternatives-list");

  let statusInterval = null;

  // Check if Backend is running
  function checkStatus() {
    chrome.runtime.sendMessage({ action: "check_backend_status" }, (response) => {
      if (chrome.runtime.lastError || !response || !response.online) {
        statusDot.className = "dot offline";
        statusText.innerText = "Backend Offline";
        if (analyzeBtn.innerText !== "Scanning Page...") {
          analyzeBtn.disabled = true;
        }
      } else {
        statusDot.className = "dot online";
        const provider = response.data?.provider_configured ? response.data.provider_configured.toUpperCase() : "ACTIVE";
        statusText.innerText = `Backend Online (${provider})`;
        if (analyzeBtn.innerText !== "Scanning Page...") {
          analyzeBtn.disabled = false;
        }
      }
    });
  }

  function startStatusPolling() {
    if (statusInterval) clearInterval(statusInterval);
    checkStatus();
    statusInterval = setInterval(checkStatus, 3000);
  }

  function stopStatusPolling() {
    if (statusInterval) {
      clearInterval(statusInterval);
      statusInterval = null;
    }
  }

  // Initial check and set interval
  startStatusPolling();

  // Load last scanned product analysis if available
  try {
    chrome.storage.local.get("vishwa_last_scan", (res) => {
      if (res && res.vishwa_last_scan && res.vishwa_last_scan.result) {
        displayResults(res.vishwa_last_scan.result, res.vishwa_last_scan.productData?.title);
      }
    });
  } catch (e) {}

  // Helper to send message to tab with automatic script injection retry
  function scrapeTabWithRetry(tabId, retriesRemaining = 1) {
    return new Promise((resolve) => {
      chrome.tabs.sendMessage(tabId, { action: "scrape_product_details" }, (response) => {
        if (chrome.runtime.lastError || !response || !response.success) {
          const errMsg = chrome.runtime.lastError?.message || "";
          
          // If content script was not injected on this tab, inject it and retry
          if (retriesRemaining > 0 && (errMsg.includes("Receiving end does not exist") || !response)) {
            chrome.runtime.sendMessage({ action: "ensure_tab_injected", tabId: tabId }, () => {
              setTimeout(() => {
                scrapeTabWithRetry(tabId, retriesRemaining - 1).then(resolve);
              }, 250);
            });
            return;
          }
          
          resolve({ success: false, error: errMsg || "Could not scrape page details." });
        } else {
          resolve(response);
        }
      });
    });
  }

  analyzeBtn.addEventListener("click", async () => {
    // Pause status polling while analysis is ongoing to avoid request collision
    stopStatusPolling();

    // Reset views
    errorPanel.classList.add("hidden");
    resultsPanel.classList.add("hidden");
    analyzeBtn.innerText = "Scanning Page...";
    analyzeBtn.disabled = true;

    try {
      // Get current active tab
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab || !tab.id) {
        throw new Error("No active browser tab found.");
      }

      // Send request to content.js in active tab to scrape page (with auto-inject fallback)
      const scrapeRes = await scrapeTabWithRetry(tab.id, 1);

      if (!scrapeRes || !scrapeRes.success) {
        showError("Could not read product information. Please navigate to a product page on Amazon, Flipkart, or any supported store and try again.");
        startStatusPolling();
        return;
      }

      const productData = scrapeRes.data;

      // Ask background.js to send to backend
      chrome.runtime.sendMessage(
        { action: "analyze_product", data: productData },
        (analysisRes) => {
          startStatusPolling();

          if (chrome.runtime.lastError || !analysisRes) {
            showError("Failed to communicate with the analysis service. Please verify backend is running on http://localhost:8000.");
            return;
          }

          if (!analysisRes.success) {
            showError(analysisRes.error || "Analysis could not be completed.");
            return;
          }

          // Display results
          displayResults(analysisRes.result);
        }
      );

    } catch (err) {
      startStatusPolling();
      showError(err.message || String(err));
    }
  });

  function showError(msg) {
    analyzeBtn.innerText = "Scan Current Page";
    analyzeBtn.disabled = false;
    errorMessage.innerText = msg;
    errorPanel.classList.remove("hidden");
    resultsPanel.classList.add("hidden");
  }

  function displayResults(data) {
    if (!data) {
      showError("Empty analysis data received.");
      return;
    }

    analyzeBtn.innerText = "Scan Current Page";
    analyzeBtn.disabled = false;
    errorPanel.classList.add("hidden");
    resultsPanel.classList.remove("hidden");

    // 1. Render Trust Level Header Card (Calm UI)
    const status = (data.trust_level || "Safe").toLowerCase();
    let verdictColor = "#10b981"; // Safe (Green)
    let badgeText = "RECOMMENDED BUY";
    let statusClass = "vishwa-ai-status-safe";
    
    if (status === "safe") {
      verdictColor = "#10b981";
      badgeText = "RECOMMENDED BUY";
      statusClass = "vishwa-ai-status-safe";
    } else if (status === "caution") {
      verdictColor = "#f59e0b";
      badgeText = "PROCEED WITH CAUTION";
      statusClass = "vishwa-ai-status-caution";
    } else {
      verdictColor = "#ef4444";
      badgeText = "AVOID / HIGH RISK";
      statusClass = "vishwa-ai-status-risky";
    }
    
    // Update score circle
    scoreCircleBadge.style.borderColor = verdictColor;
    scoreCircleBadge.style.boxShadow = `0 0 10px ${verdictColor}4D`;
    scoreCircleBadge.innerText = data.score ?? "--";
    
    // Update action badge text & colors
    actionBadgeText.innerText = badgeText;
    actionBadgeText.style.color = verdictColor;
    actionBadgeText.style.backgroundColor = `${verdictColor}1A`;
    actionBadgeText.style.borderColor = `${verdictColor}33`;
    
    // Update verdict title
    trustLevelTitle.innerText = data.verdict || "Analysis Complete";
    
    // Update summary sub-card
    trustExplanationCard.className = `vishwa-ai-metric-item ${statusClass}`;
    trustExplanation.innerText = data.summary || "Scan compiled successfully.";

    // 2. Explainability & Confidence
    confidenceValue.innerText = `${data.confidence_score ?? 90}% Confidence`;
    explainabilityText.innerText = data.explainability || "Details computed using multi-signal evaluation.";

    // 3. Seller Trust Card
    const sellerStatus = data.seller_trust?.status || "Unknown Seller";
    sellerTrustStatus.innerText = sellerStatus;
    sellerTrustStatus.className = "vishwa-ai-pill-badge";
    const sellerStatusNorm = sellerStatus.toLowerCase();
    if (sellerStatusNorm.includes("verified") || sellerStatusNorm.includes("brand") || sellerStatusNorm.includes("official")) {
      sellerTrustStatus.classList.add("vishwa-ai-pill-brand-established");
    } else if (sellerStatusNorm.includes("merchant")) {
      sellerTrustStatus.classList.add("vishwa-ai-pill-brand-d2c");
    } else {
      sellerTrustStatus.classList.add("vishwa-ai-pill-brand-unknown");
    }
    sellerTrustDetails.innerText = data.seller_trust?.details || "No seller details available.";

    // 4. Price Insight Card
    const priceRating = data.price_insight?.price_rating || "Fair Value";
    priceRatingValue.innerText = priceRating;
    priceRatingValue.className = "vishwa-ai-pill-badge";
    const priceNorm = priceRating.toLowerCase();
    if (priceNorm.includes("bargain") || priceNorm.includes("fair")) {
      priceRatingValue.classList.add("vishwa-ai-pill-price-fair");
    } else {
      priceRatingValue.classList.add("vishwa-ai-pill-price-overpriced");
    }
    priceInsightExplanation.innerText = data.price_insight?.explanation || "Price trends evaluated.";

    // 5. Review Analysis Card
    const reviewAuth = data.review_analysis?.review_authenticity || "Medium";
    reviewAuthenticityBadge.innerText = reviewAuth;
    reviewAuthenticityBadge.className = "vishwa-ai-pill-badge";
    const reviewNorm = reviewAuth.toLowerCase();
    if (reviewNorm === "high") {
      reviewAuthenticityBadge.classList.add("vishwa-ai-pill-trust-high");
    } else if (reviewNorm === "medium") {
      reviewAuthenticityBadge.classList.add("vishwa-ai-pill-trust-moderate");
    } else {
      reviewAuthenticityBadge.classList.add("vishwa-ai-pill-trust-suspicious");
    }
    reviewAnalysisExplanation.innerText = data.review_analysis?.explanation || "Reviews analyzed.";

    // 6. Community Signals
    communityReportsCount.innerText = `${data.community_signals?.scam_reports_count ?? 0} flags`;
    communitySignalsImpact.innerText = data.community_signals?.verdict_impact || "No community flags found.";

    // 7. General Summary text
    summaryText.innerText = data.summary || "";

    // 8. Render Safer Alternatives
    alternativesList.innerHTML = "";
    if (data.safer_alternatives && data.safer_alternatives.length > 0) {
      alternativesContainer.classList.remove("hidden");
      data.safer_alternatives.forEach(alt => {
        let destUrl = alt.url;
        if (!destUrl || !destUrl.startsWith("http") || destUrl.endsWith("#")) {
          const seller = (alt.seller || "Official Store").toLowerCase();
          const cleanProd = (productTitle || document.title || "")
            .replace(/\(.*?\)|\[.*?\]/g, " ")
            .replace(/\b(pack of \d+|\d+\s*ft|\d+\s*cm|\d+\s*m|battery operated|warm white|decorative|hanging|creeper|for bedroom|balcony|home decor|official)\b/gi, " ")
            .replace(/[^\w\s]/g, " ")
            .replace(/\|.*/, "")
            .trim();
          const q = cleanProd.split(/\s+/).filter(w => w.length > 2).slice(0, 4).join(" ");
          if (seller.includes("boat")) {
            destUrl = `https://www.boat-lifestyle.com/search?q=${encodeURIComponent(q || "earphones")}`;
          } else if (seller.includes("amazon")) {
            destUrl = `https://www.amazon.in/s?k=${encodeURIComponent(q || "decor")}&rh=p_72%3A1318476031&s=review-rank`;
          } else if (seller.includes("flipkart")) {
            destUrl = `https://www.flipkart.com/search?q=${encodeURIComponent(q || "decor")}&sort=popularity`;
          } else {
            destUrl = `https://www.google.com/search?q=${encodeURIComponent(q + " official buy")}`;
          }
        }

        const itemBox = document.createElement("div");
        itemBox.style.cssText = "margin-top: 8px; border-bottom: 1px solid rgba(255,255,255,0.05); padding-bottom: 8px;";
        itemBox.innerHTML = `
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <span style="font-weight: 600; font-size: 11px; color: #f3f4f6;">${alt.seller || "Alternative Seller"}</span>
            <span style="font-weight: 600; color: #c084fc; font-size: 11px;">${alt.price || ""}</span>
          </div>
          <p style="margin: 4px 0 0 0; font-size: 10px; color: #9ca3af; line-height: 1.3;">${alt.reason || ""}</p>
          <a href="${destUrl}" target="_blank" rel="noopener noreferrer" class="vishwa-ai-alternative-btn" data-url="${destUrl}">View Listing</a>
        `;

        const btn = itemBox.querySelector(".vishwa-ai-alternative-btn");
        if (btn) {
          btn.addEventListener("click", (e) => {
            e.preventDefault();
            const target = btn.getAttribute("data-url") || destUrl;
            if (chrome.tabs && chrome.tabs.create) {
              chrome.tabs.create({ url: target });
            } else {
              window.open(target, "_blank");
            }
          });
        }

        alternativesList.appendChild(itemBox);
      });
    } else {
      alternativesContainer.classList.add("hidden");
    }
  }

  // Settings Panel logic
  const settingsToggleBtn = document.getElementById("settings-toggle-btn");
  const settingsPanel = document.getElementById("settings-panel");
  const backendUrlInput = document.getElementById("backend-url-input");
  const saveBackendUrlBtn = document.getElementById("save-backend-url-btn");
  const settingsSaveNotice = document.getElementById("settings-save-notice");

  if (settingsToggleBtn && settingsPanel) {
    chrome.storage.local.get(["vishwa_backend_url", "custom_backend_url"], (res) => {
      const savedUrl = res.vishwa_backend_url || res.custom_backend_url || "";
      if (backendUrlInput) backendUrlInput.value = savedUrl;
    });

    settingsToggleBtn.addEventListener("click", () => {
      settingsPanel.classList.toggle("hidden");
    });

    if (saveBackendUrlBtn && backendUrlInput) {
      saveBackendUrlBtn.addEventListener("click", () => {
        const val = backendUrlInput.value.trim();
        chrome.storage.local.set({ vishwa_backend_url: val }, () => {
          if (settingsSaveNotice) {
            settingsSaveNotice.style.display = "block";
            setTimeout(() => { settingsSaveNotice.style.display = "none"; }, 2500);
          }
          checkStatus();
        });
      });
    }
  }
});
