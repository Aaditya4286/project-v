document.addEventListener("DOMContentLoaded", () => {
  const statusDot = document.getElementById("backend-status-dot");
  const statusText = document.getElementById("backend-status-text");
  const analyzeBtn = document.getElementById("analyze-btn");
  const resultsPanel = document.getElementById("results-panel");
  const errorPanel = document.getElementById("error-panel");
  const errorMessage = document.getElementById("error-message");

  // Re-map variables matching new Buying Confidence Engine schema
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

  // Check if Backend is running
  function checkStatus() {
    chrome.runtime.sendMessage({ action: "check_backend_status" }, (response) => {
      if (chrome.runtime.lastError || !response || !response.online) {
        statusDot.className = "dot offline";
        statusText.innerText = "Backend Offline";
        analyzeBtn.disabled = true;
      } else {
        statusDot.className = "dot online";
        statusText.innerText = `Backend Online (${response.data.provider_configured.toUpperCase()})`;
        analyzeBtn.disabled = false;
      }
    });
  }

  // Initial check and set interval
  checkStatus();
  setInterval(checkStatus, 3000);

  analyzeBtn.addEventListener("click", async () => {
    // Reset views
    errorPanel.classList.add("hidden");
    resultsPanel.classList.add("hidden");
    analyzeBtn.innerText = "Scanning Page...";
    analyzeBtn.disabled = true;

    try {
      // Get current active tab
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab) {
        throw new Error("No active tab found.");
      }

      // Check if page matches Amazon or Flipkart
      const url = tab.url;
      // Let it match all pages now (since we allow universal scraper)
      
      // Send request to content.js in active tab to scrape page
      chrome.tabs.sendMessage(tab.id, { action: "scrape_product_details" }, (scrapeRes) => {
        if (chrome.runtime.lastError || !scrapeRes || !scrapeRes.success) {
          console.error("Scrape response failure:", chrome.runtime.lastError);
          showError("Could not scrape page details. Try refreshing the page and scanned again.");
          return;
        }

        const productData = scrapeRes.data;

        // Ask background.js to hit backend
        chrome.runtime.sendMessage(
          { action: "analyze_product", data: productData },
          (analysisRes) => {
            if (chrome.runtime.lastError || !analysisRes) {
              showError("Failed to communicate with the analysis service.");
              return;
            }

            if (!analysisRes.success) {
              showError(analysisRes.error || "Analysis failed.");
              return;
            }

            // Display results
            displayResults(analysisRes.result);
          }
        );
      });

    } catch (err) {
      showError(err.message);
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
    analyzeBtn.innerText = "Scan Current Page";
    analyzeBtn.disabled = false;
    errorPanel.classList.add("hidden");
    resultsPanel.classList.remove("hidden");

    const normalizeClass = (val) => val.toLowerCase().replace(/[^a-z0-9]/g, "-").replace(/-+/g, "-");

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
    scoreCircleBadge.innerText = data.score || "--";
    
    // Update action badge text & colors
    actionBadgeText.innerText = badgeText;
    actionBadgeText.style.color = verdictColor;
    actionBadgeText.style.backgroundColor = `${verdictColor}1A`;
    actionBadgeText.style.borderColor = `${verdictColor}33`;
    
    // Update verdict title
    trustLevelTitle.innerText = data.verdict || "--";
    
    // Update summary sub-card
    trustExplanationCard.className = `vishwa-ai-metric-item ${statusClass}`;
    trustExplanation.innerText = data.summary || "Scan compiled successfully.";

    // 2. Explainability & Confidence
    confidenceValue.innerText = `${data.confidence_score || 90}% Confidence`;
    explainabilityText.innerText = data.explainability || "No reasoning details returned.";

    // 3. Seller Trust Card
    sellerTrustStatus.innerText = data.seller_trust.status;
    sellerTrustStatus.className = "vishwa-ai-pill-badge";
    const sellerStatusNorm = data.seller_trust.status.toLowerCase();
    if (sellerStatusNorm.includes("verified") || sellerStatusNorm.includes("brand")) {
      sellerTrustStatus.classList.add("vishwa-ai-pill-brand-established");
    } else if (sellerStatusNorm.includes("merchant")) {
      sellerTrustStatus.classList.add("vishwa-ai-pill-brand-d2c");
    } else {
      sellerTrustStatus.classList.add("vishwa-ai-pill-brand-unknown");
    }
    sellerTrustDetails.innerText = data.seller_trust.details;

    // 4. Price Insight Card
    priceRatingValue.innerText = data.price_insight.price_rating;
    priceRatingValue.className = "vishwa-ai-pill-badge";
    const priceNorm = data.price_insight.price_rating.toLowerCase();
    if (priceNorm.includes("bargain") || priceNorm.includes("fair")) {
      priceRatingValue.classList.add("vishwa-ai-pill-price-fair");
    } else {
      priceRatingValue.classList.add("vishwa-ai-pill-price-overpriced");
    }
    priceInsightExplanation.innerText = data.price_insight.explanation;

    // 5. Review Analysis Card
    reviewAuthenticityBadge.innerText = data.review_analysis.review_authenticity;
    reviewAuthenticityBadge.className = "vishwa-ai-pill-badge";
    const reviewNorm = data.review_analysis.review_authenticity.toLowerCase();
    if (reviewNorm === "high") {
      reviewAuthenticityBadge.classList.add("vishwa-ai-pill-trust-high");
    } else if (reviewNorm === "medium") {
      reviewAuthenticityBadge.classList.add("vishwa-ai-pill-trust-moderate");
    } else {
      reviewAuthenticityBadge.classList.add("vishwa-ai-pill-trust-suspicious");
    }
    reviewAnalysisExplanation.innerText = data.review_analysis.explanation;

    // 6. Community Signals
    communityReportsCount.innerText = `${data.community_signals.scam_reports_count} flags`;
    communitySignalsImpact.innerText = data.community_signals.verdict_impact;

    // 7. General Summary text
    summaryText.innerText = data.summary;

    // 8. Render Safer Alternatives
    alternativesList.innerHTML = "";
    if (data.safer_alternatives && data.safer_alternatives.length > 0) {
      alternativesContainer.classList.remove("hidden");
      data.safer_alternatives.forEach(alt => {
        const itemBox = document.createElement("div");
        itemBox.style.cssText = "margin-top: 8px; border-bottom: 1px solid rgba(255,255,255,0.05); padding-bottom: 8px;";
        itemBox.innerHTML = `
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <span style="font-weight: 600; font-size: 11px; color: #f3f4f6;">${alt.seller}</span>
            <span style="font-weight: 600; color: #c084fc; font-size: 11px;">${alt.price}</span>
          </div>
          <p style="margin: 4px 0 0 0; font-size: 10px; color: #9ca3af; line-height: 1.3;">${alt.reason}</p>
          <a href="${alt.url}" target="_blank" class="vishwa-ai-alternative-btn">View Listing</a>
        `;
        alternativesList.appendChild(itemBox);
      });
    } else {
      alternativesContainer.classList.add("hidden");
    }
  }
});
