// Content Script for Vishwa AI (Project V)

function scrapeAmazon() {
  const titleEl = document.querySelector("#productTitle");
  const title = titleEl ? titleEl.innerText.trim() : "";

  // Try multiple price selectors commonly used on Amazon
  let price = "";
  const priceSelectors = [
    ".a-price .a-offscreen",
    "#priceblock_ourprice",
    "#priceblock_dealprice",
    ".apexPriceToPay .a-offscreen",
    "#corePrice_feature_div .a-offscreen"
  ];
  
  for (const selector of priceSelectors) {
    const el = document.querySelector(selector);
    if (el && el.innerText && el.innerText.trim()) {
      price = el.innerText.trim();
      break;
    }
  }

  // Fallback price logic if no offscreen text was found
  if (!price) {
    const whole = document.querySelector(".a-price-whole")?.innerText?.trim();
    const fraction = document.querySelector(".a-price-fraction")?.innerText?.trim();
    if (whole) {
      price = whole + (fraction ? "." + fraction : "");
    }
  }

  // Scrape ratings & review counts
  const ratingVal = document.querySelector("#acrPopover")?.getAttribute("title") || 
                    document.querySelector(".a-icon-star .a-icon-alt")?.innerText || "";
  const reviewsCount = document.querySelector("#acrCustomerReviewText")?.innerText || "";
  const rating = ratingVal ? `${ratingVal} (${reviewsCount})`.trim() : "";

  // Scrape seller information
  const seller = document.querySelector("#merchant-info")?.innerText?.trim() || 
                 document.querySelector("#bylineInfo")?.innerText?.trim() || "";

  // Scrape top reviews directly visible on the page
  const reviewElements = document.querySelectorAll("span[data-hook='review-body']");
  const reviews = [];
  reviewElements.forEach((el, index) => {
    if (index < 5 && el.innerText.trim()) {
      reviews.push(el.innerText.trim());
    }
  });

  return { title, price, rating, seller, url: window.location.href, reviews };
}

function scrapeFlipkart() {
  const title = document.querySelector("span.B_NuCI")?.innerText?.trim() || 
                document.querySelector("h1")?.innerText?.trim() || "";

  const price = document.querySelector("div._30jeq3._16Jk6d")?.innerText?.trim() || 
                document.querySelector("div._30jeq3")?.innerText?.trim() || "";

  const ratingVal = document.querySelector("div._3LWZlK")?.innerText?.trim() || "";
  const reviewsCount = document.querySelector("span._2_R_DZ")?.innerText?.trim() || "";
  const rating = ratingVal ? `${ratingVal} stars (${reviewsCount})` : "";

  const seller = document.querySelector("#sellerName")?.innerText?.trim() || "";

  // Scrape top reviews directly visible on the page
  const reviewElements = document.querySelectorAll("div.t-yD1B, div.qwj9F+");
  const reviews = [];
  reviewElements.forEach((el, index) => {
    if (index < 5 && el.innerText.trim()) {
      reviews.push(el.innerText.trim());
    }
  });

  return { title, price, rating, seller, url: window.location.href, reviews };
}

// Scans JSON-LD <script> tags for Schema.org Product specifications
function getJsonLdProductData() {
  const scripts = document.querySelectorAll('script[type="application/ld+json"]');
  for (const script of scripts) {
    try {
      const json = JSON.parse(script.textContent);
      
      // Helper function to recursively search JSON data for a Product node
      const searchProduct = (obj) => {
        if (!obj || typeof obj !== 'object') return null;
        if (obj['@type'] === 'Product' || (Array.isArray(obj['@type']) && obj['@type'].includes('Product'))) {
          return obj;
        }
        if (Array.isArray(obj)) {
          for (const item of obj) {
            const found = searchProduct(item);
            if (found) return found;
          }
        }
        if (obj['@graph'] && Array.isArray(obj['@graph'])) {
          for (const item of obj['@graph']) {
            const found = searchProduct(item);
            if (found) return found;
          }
        }
        // Check properties which might nest products
        for (const key in obj) {
          if (typeof obj[key] === 'object') {
            const found = searchProduct(obj[key]);
            if (found) return found;
          }
        }
        return null;
      };

      const product = searchProduct(json);
      if (product) return product;
    } catch (e) {
      // Ignore JSON parse errors in pages
    }
  }
  return null;
}

// Generic metadata scraper for all other sites (boAt, Zepto, Shopify stores, etc.)
function scrapeGeneric() {
  const schema = getJsonLdProductData();
  let title = "";
  let price = "";
  let seller = "";
  let rating = "";

  // 1. Scrape Title
  if (schema && schema.name) {
    title = schema.name;
  } else {
    title = document.querySelector("meta[property='og:title']")?.getAttribute("content") ||
            document.querySelector("meta[name='twitter:title']")?.getAttribute("content") ||
            document.querySelector("h1")?.innerText?.trim() ||
            document.title;
  }

  // 2. Scrape Price
  if (schema && schema.offers) {
    const offers = schema.offers;
    if (Array.isArray(offers) && offers.length > 0) {
      price = offers[0].price || offers[0].lowPrice || "";
      if (price && offers[0].priceCurrency) {
        price = `${offers[0].priceCurrency} ${price}`;
      }
    } else if (offers.price || offers.lowPrice) {
      price = offers.price || offers.lowPrice;
      if (offers.priceCurrency) {
        price = `${offers.priceCurrency} ${price}`;
      }
    }
  }
  
  if (!price) {
    // Try meta tags
    price = document.querySelector("meta[property='og:price:amount']")?.getAttribute("content") ||
            document.querySelector("meta[property='product:price:amount']")?.getAttribute("content") ||
            document.querySelector("meta[property='og:price:standard']")?.getAttribute("content") ||
            document.querySelector("meta[name='twitter:data1']")?.getAttribute("content"); // Shopify price format
            
    // Try currency symbols on the page
    if (!price) {
      const priceElement = document.querySelector("[class*='price'], [id*='price'], .price, #price");
      if (priceElement) {
        price = priceElement.innerText.trim();
      }
    }
  }

  // 3. Scrape Seller/Brand
  if (schema) {
    if (schema.brand) {
      seller = schema.brand.name || schema.brand || "";
    } else if (schema.offers && schema.offers.seller) {
      seller = schema.offers.seller.name || "";
    }
  }
  if (!seller) {
    seller = document.querySelector("meta[property='og:site_name']")?.getAttribute("content") ||
             window.location.hostname.replace("www.", "");
  }

  // 4. Scrape Rating
  if (schema && schema.aggregateRating) {
    const ratingVal = schema.aggregateRating.ratingValue;
    const reviewCount = schema.aggregateRating.reviewCount || schema.aggregateRating.ratingCount || "";
    rating = `${ratingVal} stars (${reviewCount} reviews)`;
  } else {
    // Try elements on page
    const ratingEl = document.querySelector("[class*='rating'], [id*='rating']");
    if (ratingEl) {
      rating = ratingEl.innerText.trim();
    }
  }

  return {
    title: title || "Unknown Product",
    price: price || "Price not found",
    rating: rating || "No ratings yet",
    seller: seller || "Unknown Seller",
    url: window.location.href,
    reviews: []
  };
}

function getProductDetails() {
  const url = window.location.href;
  if (url.includes("amazon.com") || url.includes("amazon.in")) {
    return scrapeAmazon();
  } else if (url.includes("flipkart.com")) {
    return scrapeFlipkart();
  } else {
    return scrapeGeneric();
  }
}

// Determines if we are on a valid product page
function isProductPage() {
  const url = window.location.href;
  // Specific domains product detection
  if (url.includes("amazon.com") || url.includes("amazon.in")) {
    return url.includes("/dp/") || url.includes("/gp/product/");
  }
  if (url.includes("flipkart.com")) {
    return url.includes("/p/");
  }

  // Meta check (Very common for shopify, woocommerce, Zepto, etc.)
  const ogType = document.querySelector("meta[property='og:type']")?.getAttribute("content");
  if (ogType === "product" || ogType === "og:product") {
    return true;
  }

  // JSON-LD Check
  const schema = getJsonLdProductData();
  if (schema) return true;

  // URL indicators check
  const path = window.location.pathname.toLowerCase();
  if (path.includes("/product/") || path.includes("/products/") || path.includes("/item/") || path.includes("/p/")) {
    return true;
  }

  return false;
}

// Renders the pulsing loader view directly inside the injected sidebar
function showLoaderInCard() {
  let card = document.querySelector(".vishwa-ai-card-injected");
  if (!card) {
    card = document.createElement("div");
    card.className = "vishwa-ai-card-injected";
    document.body.appendChild(card);
  }

  card.innerHTML = `
    <div class="vishwa-ai-header">
      <span class="vishwa-ai-logo-text">Project V Scanner</span>
      <button class="vishwa-ai-close-btn">&times;</button>
    </div>
    <div class="vishwa-ai-scanner-line"></div>
    <div class="vishwa-ai-body">
      <div class="vishwa-ai-loader-container">
        <div class="vishwa-ai-loader-spinner-outer">
          <div class="vishwa-ai-loader-spinner"></div>
          <div class="vishwa-ai-loader-scanner-core">🔍</div>
        </div>
        <div class="vishwa-ai-loader-text-status" id="vishwa-ai-status-phase">Extracting product data...</div>
        <div class="vishwa-ai-loader-text-desc">Scanning page microdata formats...</div>
      </div>
    </div>
  `;

  // Hook up close event
  card.querySelector(".vishwa-ai-close-btn").addEventListener("click", () => {
    card.classList.remove("visible");
  });

  card.classList.add("visible");

  // Spin status text updates
  const phases = [
    { title: "Extracting page schema...", desc: "Scanning microdata formats and JSON-LD markup..." },
    { title: "Verifying merchant trust...", desc: "Assessing brand tier and seller profile metrics..." },
    { title: "Checking rating legitimacy...", desc: "Evaluating reviews authenticity and distribution..." },
    { title: "Evaluating pricing fairness...", desc: "Comparing listing value with market benchmarks..." },
    { title: "Compiling intelligence report...", desc: "Performing final consensus check..." }
  ];

  let currentPhase = 0;
  const intervalId = setInterval(() => {
    const statusTextEl = document.getElementById("vishwa-ai-status-phase");
    const descTextEl = card.querySelector(".vishwa-ai-loader-text-desc");
    if (statusTextEl && descTextEl && currentPhase < phases.length) {
      statusTextEl.innerText = phases[currentPhase].title;
      descTextEl.innerText = phases[currentPhase].desc;
      currentPhase++;
    } else {
      clearInterval(intervalId);
    }
  }, 900);

  return intervalId;
}

// Create and show the result side-panel directly on the webpage
function injectResultCard(data) {
  // Normalize schema to support both flat legacy responses and nested structures
  if (data && !data.seller_trust) {
    console.warn("Vishwa AI: Normalizing legacy API schema...");
    data.seller_trust = {
      score: data.score || 50,
      status: data.brand_tier || "Unknown Seller",
      details: `Merchant tier evaluated as ${data.brand_tier || "unknown merchant"}.`
    };
  }
  if (data && !data.price_insight) {
    data.price_insight = {
      price_rating: data.price_rating || "Fair Value",
      history_status: "Stable",
      explanation: "Pricing checked against database constraints."
    };
  }
  if (data && !data.review_analysis) {
    data.review_analysis = {
      authenticity_score: 100 - (data.fake_review_score || 0),
      review_authenticity: data.review_authenticity || (data.review_trust ? (data.review_trust.toLowerCase().includes("high") ? "High" : "Medium") : "High"),
      explanation: data.authenticity_explanation || "Reviews assessment complete."
    };
  }
  if (data && !data.community_signals) {
    data.community_signals = {
      scam_reports_count: 0,
      verdict_impact: "No community flags found."
    };
  }
  if (data && !data.safer_alternatives) {
    data.safer_alternatives = [];
  }
  if (data && !data.trust_level) {
    const score = data.score || 50;
    data.trust_level = score >= 75 ? "Safe" : (score >= 60 ? "Caution" : "Risky");
  }

  let card = document.querySelector(".vishwa-ai-card-injected");
  if (!card) {
    card = document.createElement("div");
    card.className = "vishwa-ai-card-injected";
    document.body.appendChild(card);
  }

  const normalizeClass = (val) => val.toLowerCase().replace(/[^a-z0-9]/g, "-").replace(/-+/g, "-");

  // Resolve Trust Status Header variables (Calm UI)
  const status = (data.trust_level || "Safe").toLowerCase();
  let statusClass = "vishwa-ai-status-safe";
  let statusTitle = "🟢 Safe Option";
  let verdictColor = "#10b981"; // Safe (Green)
  let actionBadgeText = "RECOMMENDED BUY";
  
  if (status === "caution") {
    statusClass = "vishwa-ai-status-caution";
    statusTitle = "🟡 Caution Advised";
    verdictColor = "#f59e0b"; // Warning (Orange)
    actionBadgeText = "PROCEED WITH CAUTION";
  } else if (status === "risky") {
    statusClass = "vishwa-ai-status-risky";
    statusTitle = "🔴 High Risk Signals";
    verdictColor = "#ef4444"; // Danger (Red)
    actionBadgeText = "AVOID / HIGH RISK";
  }

  // Resolve Seller Badge class
  const sellerStatus = data.seller_trust.status;
  const sellerStatusNorm = sellerStatus.toLowerCase();
  let sellerClass = "vishwa-ai-pill-brand-unknown";
  if (sellerStatusNorm.includes("verified") || sellerStatusNorm.includes("brand")) {
    sellerClass = "vishwa-ai-pill-brand-established";
  } else if (sellerStatusNorm.includes("merchant")) {
    sellerClass = "vishwa-ai-pill-brand-d2c";
  }

  // Resolve Price Badge class
  const priceRating = data.price_insight.price_rating;
  const priceNorm = priceRating.toLowerCase();
  const priceClass = (priceNorm.includes("bargain") || priceNorm.includes("fair")) 
    ? "vishwa-ai-pill-price-fair" 
    : "vishwa-ai-pill-price-overpriced";

  // Resolve Review Badge class
  const reviewAuth = data.review_analysis.review_authenticity;
  const reviewNorm = reviewAuth.toLowerCase();
  let reviewClass = "vishwa-ai-pill-trust-none";
  if (reviewNorm === "high") {
    reviewClass = "vishwa-ai-pill-trust-high";
  } else if (reviewNorm === "medium") {
    reviewClass = "vishwa-ai-pill-trust-moderate";
  } else if (reviewNorm === "low") {
    reviewClass = "vishwa-ai-pill-trust-suspicious";
  }

  card.innerHTML = `
    <div class="vishwa-ai-header">
      <span class="vishwa-ai-logo-text">Vishwa AI Scanner</span>
      <button class="vishwa-ai-close-btn">&times;</button>
    </div>
    
    <div class="vishwa-ai-body" style="overflow-y: auto !important; max-height: 500px !important; display: flex !important; flex-direction: column !important; gap: 10px !important;">
      
      <!-- Instant Verdict Header -->
      <div style="display: flex !important; align-items: center !important; gap: 14px !important; background-color: #151821 !important; border: 1px solid rgba(255, 255, 255, 0.08) !important; padding: 12px 14px !important; border-radius: 12px !important; font-family: 'Outfit', sans-serif !important; box-shadow: 0 4px 15px rgba(0, 0, 0, 0.2) !important;">
        <!-- Glowing circular score ring -->
        <div style="width: 44px !important; height: 44px !important; border-radius: 50% !important; border: 3px solid ${verdictColor} !important; display: flex !important; justify-content: center !important; align-items: center !important; font-size: 15px !important; font-weight: 700 !important; color: #ffffff !important; box-shadow: 0 0 10px ${verdictColor}4D !important; flex-shrink: 0 !important; font-family: 'Outfit', sans-serif !important;">
          ${data.score}
        </div>
        <!-- Verdict text and recommendation badge -->
        <div style="display: flex !important; flex-direction: column !important; gap: 3px !important; font-family: 'Outfit', sans-serif !important; flex-grow: 1 !important;">
          <span style="font-size: 8px !important; font-weight: 700 !important; text-transform: uppercase !important; letter-spacing: 0.8px !important; color: ${verdictColor} !important; background-color: ${verdictColor}1A !important; padding: 2px 6px !important; border-radius: 4px !important; border: 1px solid ${verdictColor}33 !important; width: fit-content !important; font-family: 'Outfit', sans-serif !important;">
            ${actionBadgeText}
          </span>
          <span style="font-size: 13px !important; font-weight: 700 !important; color: #ffffff !important; font-family: 'Outfit', sans-serif !important; line-height: 1.2 !important;">
            ${data.verdict}
          </span>
        </div>
      </div>

      <!-- Quick Summary Sub-bar -->
      <div class="vishwa-ai-metric-item ${statusClass}" style="padding: 10px 12px !important; margin: 0 !important; border-radius: 8px !important;">
        <p style="margin: 0 !important; font-size: 10px !important; font-weight: 500 !important; font-family: 'Outfit', sans-serif !important; line-height: 1.3 !important; color: inherit !important;">${data.summary}</p>
      </div>

      <!-- Scan Reasoning (Explainability) & Confidence -->
      <div style="background-color: rgba(139, 92, 246, 0.05) !important; border: 1px solid rgba(139, 92, 246, 0.22) !important; border-left: 4px solid #a78bfa !important; padding: 12px !important; border-radius: 8px !important; font-size: 10px !important; line-height: 1.4 !important; color: #e5e7eb !important; font-family: 'Outfit', sans-serif !important; box-shadow: 0 4px 12px rgba(139, 92, 246, 0.05) !important;">
        <div style="display: flex !important; justify-content: space-between !important; align-items: center !important; margin-bottom: 6px !important;">
          <h5 style="margin: 0 !important; color: #c084fc !important; font-size: 10px !important; font-weight: 700 !important; font-family: 'Outfit', sans-serif !important; text-transform: uppercase !important; letter-spacing: 0.5px !important;">Why this Verdict?</h5>
          <span style="font-weight: 600 !important; color: #a78bfa !important; font-size: 9px !important;">${data.confidence_score}% Confidence</span>
        </div>
        <p style="margin: 0 !important; font-size: 10px !important; color: #e5e7eb !important; line-height: 1.4 !important;">${data.explainability}</p>
      </div>

      <!-- Collapsible Scan Metrics -->
      <div class="vishwa-ai-metrics-container">
        
        <!-- Seller Trust -->
        <div class="vishwa-ai-metric-item">
          <div class="vishwa-ai-metric-header">
            <span class="vishwa-ai-metric-title">🛡️ Seller Trust</span>
            <span class="vishwa-ai-pill-badge ${sellerClass}">${sellerStatus}</span>
          </div>
          <p class="vishwa-ai-metric-desc">${data.seller_trust.details}</p>
        </div>

        <!-- Price Intelligence -->
        <div class="vishwa-ai-metric-item">
          <div class="vishwa-ai-metric-header">
            <span class="vishwa-ai-metric-title">💰 Price Insight</span>
            <span class="vishwa-ai-pill-badge ${priceClass}">${priceRating}</span>
          </div>
          <p class="vishwa-ai-metric-desc">${data.price_insight.explanation}</p>
        </div>

        <!-- Review Authenticity -->
        <div class="vishwa-ai-metric-item">
          <div class="vishwa-ai-metric-header">
            <span class="vishwa-ai-metric-title">⭐ Review Analysis</span>
            <span class="vishwa-ai-pill-badge ${reviewClass}">${reviewAuth}</span>
          </div>
          <p class="vishwa-ai-metric-desc">${data.review_analysis.explanation}</p>
        </div>

        <!-- Community Signals -->
        <div class="vishwa-ai-metric-item">
          <div class="vishwa-ai-metric-header">
            <span class="vishwa-ai-metric-title">👥 Community Signals</span>
            <span style="font-size: 9px !important; font-weight: 600 !important; color: #9ca3af !important;">${data.community_signals.scam_reports_count} flags</span>
          </div>
          <p class="vishwa-ai-metric-desc">${data.community_signals.verdict_impact}</p>
        </div>

      </div>

      <!-- Safer Alternatives (Conditional) -->
      ${data.safer_alternatives && data.safer_alternatives.length > 0 ? `
        <div class="vishwa-ai-alternative-box">
          <h4 class="vishwa-ai-alternative-title">💡 Safer Alternative Available</h4>
          <div id="vishwa-ai-alternatives-list">
            ${data.safer_alternatives.map(alt => `
              <div style="margin-top: 6px; border-bottom: 1px solid rgba(255,255,255,0.05); padding-bottom: 6px; font-family: 'Outfit', sans-serif !important;">
                <div style="display: flex !important; justify-content: space-between !important; align-items: center !important;">
                  <span style="font-weight: 600 !important; font-size: 10px !important; color: #f3f4f6 !important;">${alt.seller}</span>
                  <span style="font-weight: 600 !important; color: #c084fc !important; font-size: 10px !important;">${alt.price}</span>
                </div>
                <p style="margin: 2px 0 0 0 !important; font-size: 9px !important; color: #e5e7eb !important; line-height: 1.3 !important;">${alt.reason}</p>
                <a href="${alt.url}" target="_blank" class="vishwa-ai-alternative-btn">View Listing</a>
              </div>
            `).join("")}
          </div>
        </div>
      ` : ""}

    </div>
  `;

  // Hook up close event
  card.querySelector(".vishwa-ai-close-btn").addEventListener("click", () => {
    card.classList.remove("visible");
  });

  // Slide-in effect
  setTimeout(() => {
    card.classList.add("visible");
  }, 100);
}

// Injects an error panel inside the sidebar card if the scan fails
function showErrorInCard(msg) {
  let card = document.querySelector(".vishwa-ai-card-injected");
  if (!card) {
    card = document.createElement("div");
    card.className = "vishwa-ai-card-injected";
    document.body.appendChild(card);
  }
  card.innerHTML = `
    <div class="vishwa-ai-header">
      <span class="vishwa-ai-logo-text">Scan Failed</span>
      <button class="vishwa-ai-close-btn">&times;</button>
    </div>
    <div class="vishwa-ai-body" style="padding: 20px !important; text-align: center !important; font-family: 'Outfit', sans-serif !important; display: flex !important; flex-direction: column !important; align-items: center !important; gap: 8px !important;">
      <div style="font-size: 28px !important; margin-bottom: 4px !important;">⚠️</div>
      <p style="font-size: 11px !important; color: #f87171 !important; line-height: 1.4 !important; margin: 0 0 10px 0 !important; font-weight: 500 !important; text-align: center !important;">${msg}</p>
      <button class="vishwa-ai-alternative-btn" id="vishwa-ai-error-dismiss" style="margin-top: 5px !important; width: 100px !important;">Dismiss</button>
    </div>
  `;
  card.querySelector(".vishwa-ai-close-btn").addEventListener("click", () => {
    card.classList.remove("visible");
  });
  card.querySelector("#vishwa-ai-error-dismiss").addEventListener("click", () => {
    card.classList.remove("visible");
  });
  card.classList.add("visible");
}

// Injects a Floating Action Button (FAB) on product pages for easy analysis trigger
function injectFloatingButton() {
  if (!isProductPage()) return;

  // Prevent duplicate FABs
  if (document.getElementById("vishwa-ai-fab")) return;

  const fab = document.createElement("div");
  fab.id = "vishwa-ai-fab";
  
  // Custom Inline CSS styling to guarantee consistent look regardless of webpage stylesheet
  fab.style.cssText = `
    position: fixed !important;
    bottom: 30px !important;
    right: 30px !important;
    z-index: 2147483646 !important;
    background: linear-gradient(135deg, #a78bfa 0%, #8b5cf6 50%, #6d28d9 100%) !important;
    color: #ffffff !important;
    padding: 12px 20px !important;
    border-radius: 30px !important;
    font-family: 'Outfit', sans-serif !important;
    font-size: 13px !important;
    font-weight: 600 !important;
    cursor: pointer !important;
    box-shadow: 0 6px 20px rgba(139, 92, 246, 0.4) !important;
    display: flex !important;
    align-items: center !important;
    gap: 8px !important;
    transition: transform 0.2s ease, box-shadow 0.2s ease !important;
    user-select: none !important;
  `;
  
  fab.innerHTML = `<span>✨</span><span>Analyze with Vishwa AI</span>`;
  
  fab.addEventListener("mouseenter", () => {
    fab.style.transform = "scale(1.05) translateY(-2px)";
    fab.style.boxShadow = "0 8px 25px rgba(139, 92, 246, 0.55)";
  });
  
  fab.addEventListener("mouseleave", () => {
    fab.style.transform = "scale(1) translateY(0)";
    fab.style.boxShadow = "0 6px 20px rgba(139, 92, 246, 0.4)";
  });

  fab.addEventListener("click", () => {
    // Show high-tech loading panel immediately inside the sidebar
    const intervalId = showLoaderInCard();

    try {
      const productDetails = getProductDetails();

      // Ask background script to contact the local AI engine
      chrome.runtime.sendMessage({ action: "analyze_product", data: productDetails }, (response) => {
        // Clear status updating interval
        clearInterval(intervalId);

        if (chrome.runtime.lastError || !response) {
          console.error("Vishwa AI SendMessage Error:", chrome.runtime.lastError);
          showErrorInCard("Failed to contact the backend service. Make sure your local FastAPI server is running on localhost:8000!");
          return;
        }

        if (!response.success) {
          showErrorInCard(response.error || "An unknown analysis error occurred.");
          return;
        }

        try {
          injectResultCard(response.result);
        } catch (err) {
          console.error("Vishwa AI Render Error:", err);
          showErrorInCard("Visual Render Error: " + err.message);
        }
      });
    } catch (e) {
      clearInterval(intervalId);
      console.error("Vishwa AI Scraper Error:", e);
      showErrorInCard("Scraper Error: " + e.message);
    }
  });

  document.body.appendChild(fab);
}

// Listen for scrape request messages from extension popup.js
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "scrape_product_details") {
    try {
      const details = getProductDetails();
      sendResponse({ success: true, data: details });
    } catch (error) {
      sendResponse({ success: false, error: error.message });
    }
  }
  return true;
});

// Run setup
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", injectFloatingButton);
} else {
  injectFloatingButton();
}
