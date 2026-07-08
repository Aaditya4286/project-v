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

  return { title, price, rating, seller, url: window.location.href };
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

  return { title, price, rating, seller, url: window.location.href };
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
    url: window.location.href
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

// Create and show the result side-panel directly on the webpage
function injectResultCard(data) {
  let card = document.querySelector(".vishwa-ai-card-injected");
  if (!card) {
    card = document.createElement("div");
    card.className = "vishwa-ai-card-injected";
    document.body.appendChild(card);
  }

  function getVerdictColor(score) {
    if (score >= 80) return "#10b981"; // Success green
    if (score >= 50) return "#f59e0b"; // Warning orange
    return "#ef4444"; // Danger red
  }

  card.innerHTML = `
    <div class="vishwa-ai-header">
      <span class="vishwa-ai-logo-text">Project V Analysis</span>
      <button class="vishwa-ai-close-btn">&times;</button>
    </div>
    <div class="vishwa-ai-body">
      <div class="vishwa-ai-main-score">
        <div class="vishwa-ai-score-ring" style="border-color: ${getVerdictColor(data.score)} !important; box-shadow: 0 0 10px ${getVerdictColor(data.score)}4D !important;">
          ${data.score}
        </div>
        <div class="vishwa-ai-verdict-wrap">
          <span class="vishwa-ai-verdict-lbl">Verdict</span>
          <span class="vishwa-ai-verdict-val" style="color: ${getVerdictColor(data.score)} !important;">
            ${data.verdict}
          </span>
        </div>
      </div>
      
      <p class="vishwa-ai-summary">${data.summary}</p>
      
      <div class="vishwa-ai-proscons">
        <div class="vishwa-ai-pros">
          <h5>Pros</h5>
          <ul class="vishwa-ai-list">
            ${data.pros.map(pro => `<li>${pro}</li>`).join("")}
          </ul>
        </div>
        <div class="vishwa-ai-cons">
          <h5>Cons</h5>
          <ul class="vishwa-ai-list">
            ${data.cons.map(con => `<li>${con}</li>`).join("")}
          </ul>
        </div>
      </div>
      
      ${data.warning_flags && data.warning_flags.length > 0 ? `
        <div class="vishwa-ai-warnings">
          <h5>⚠️ Warnings</h5>
          <ul class="vishwa-ai-list">
            ${data.warning_flags.map(flag => `<li>${flag}</li>`).join("")}
          </ul>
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
  
  fab.innerHTML = `<span>✨</span><span>Analyze with Project V</span>`;
  
  fab.addEventListener("mouseenter", () => {
    fab.style.transform = "scale(1.05) translateY(-2px)";
    fab.style.boxShadow = "0 8px 25px rgba(139, 92, 246, 0.55)";
  });
  
  fab.addEventListener("mouseleave", () => {
    fab.style.transform = "scale(1) translateY(0)";
    fab.style.boxShadow = "0 6px 20px rgba(139, 92, 246, 0.4)";
  });

  fab.addEventListener("click", () => {
    fab.innerHTML = `<span>🔄</span><span>Analyzing...</span>`;
    fab.style.pointerEvents = "none";

    const productDetails = getProductDetails();

    // Ask background script to contact the local AI engine
    chrome.runtime.sendMessage({ action: "analyze_product", data: productDetails }, (response) => {
      // Restore FAB text
      fab.innerHTML = `<span>✨</span><span>Analyze with Project V</span>`;
      fab.style.pointerEvents = "auto";

      if (chrome.runtime.lastError || !response) {
        alert("Failed to contact the backend service. Make sure your FastAPI server is running on localhost:8000!");
        return;
      }

      if (!response.success) {
        alert("Error running analysis: " + (response.error || "Unknown Error"));
        return;
      }

      injectResultCard(response.result);
    });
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
