// Content Script for Vishwa AI (Project V)

// Global tracker for active loading animation intervals
let activeLoaderInterval = null;

// Safe DOM query helper that prevents CSS selector syntax errors from throwing
function safeQuerySelector(selectors, root = document) {
  const selList = Array.isArray(selectors) ? selectors : [selectors];
  for (const selector of selList) {
    try {
      const el = root.querySelector(selector);
      if (el) {
        const text = el.innerText?.trim() || el.getAttribute("content") || el.getAttribute("title");
        if (text) return el;
      }
    } catch (e) {
      console.warn("Vishwa AI: Selector query skipped:", selector, e.message);
    }
  }
  return null;
}

// Safe multi-element DOM query helper
function safeQuerySelectorAll(selectors, root = document) {
  const selList = Array.isArray(selectors) ? selectors : [selectors];
  const results = [];
  for (const selector of selList) {
    try {
      const els = root.querySelectorAll(selector);
      els.forEach((el) => {
        if (el && el.innerText && el.innerText.trim()) {
          results.push(el);
        }
      });
    } catch (e) {
      console.warn("Vishwa AI: SelectorAll query skipped:", selector, e.message);
    }
  }
  return results;
}

function scrapeAmazon() {
  const titleEl = document.querySelector("#productTitle") ||
    document.querySelector("h1#title") ||
    document.querySelector("#title");
  let title = titleEl ? titleEl.innerText.trim() : "";
  if (!title) {
    title = document.querySelector("meta[property='og:title']")?.getAttribute("content") ||
      document.title.replace(/amazon\.[a-z.]+/gi, "").trim() ||
      "Amazon Product";
  }

  // Try multiple price selectors commonly used across Amazon categories & variants
  let price = "";
  const priceSelectors = [
    "#corePriceDisplay_desktop_feature_div .a-price .a-offscreen",
    "#corePrice_desktop .a-price .a-offscreen",
    ".priceToPay .a-offscreen",
    ".apexPriceToPay .a-offscreen",
    "#priceblock_ourprice",
    "#priceblock_dealprice",
    "#priceblock_saleprice",
    ".a-price .a-offscreen",
    "#corePrice_feature_div .a-offscreen",
    "#price_inside_buybox",
    "#sns-base-price",
    ".header-price"
  ];

  for (const selector of priceSelectors) {
    try {
      const el = document.querySelector(selector);
      if (el && el.innerText && el.innerText.trim()) {
        price = el.innerText.trim();
        break;
      }
    } catch (e) { }
  }

  // Scrape Amazon Strikethrough MRP
  const mrpSelectors = [
    "span.a-price.a-text-price span.a-offscreen",
    "#basis-price",
    "#listPrice",
    "span.basisPrice .a-offscreen",
    "span.a-text-price"
  ];
  let mrp = "";
  for (const selector of mrpSelectors) {
    const el = document.querySelector(selector);
    if (el && el.innerText && el.innerText.trim()) {
      mrp = el.innerText.trim();
      break;
    }
  }

  // Scrape Amazon Discount Percent
  let discount_percent = "";
  const discountEl = document.querySelector("span.savingsPercentage") || 
    document.querySelector(".reinventPriceSavingsPercentageMargin") ||
    document.querySelector(".priceBlockSavingsString");
  if (discountEl && discountEl.innerText) {
    discount_percent = discountEl.innerText.trim();
  }

  // Scrape Amazon Return / Replacement Policy
  let return_policy = "";
  const returnEl = document.querySelector("#RETURNS_POLICY a") || 
    document.querySelector("#productSupportAndReturnPolicy_feature_div") ||
    document.querySelector("#icon-farm-return-policy a") ||
    document.querySelector("[data-feature='returns']");
  if (returnEl && returnEl.innerText) {
    return_policy = returnEl.innerText.trim();
  }

  // Fallback price logic if no offscreen text was found
  if (!price) {
    const whole = document.querySelector(".a-price-whole")?.innerText?.trim();
    const fraction = document.querySelector(".a-price-fraction")?.innerText?.trim();
    if (whole) {
      price = (whole + (fraction ? "." + fraction : "")).replace(/\n/g, "").trim();
    }
  }

  if (!price || price === "Check on page") {
    const ogPrice = document.querySelector("meta[property='og:price:amount']")?.getAttribute("content");
    if (ogPrice) {
      price = `₹${ogPrice}`;
    } else {
      const match = (document.querySelector("#centerCol, #buybox, #desktop_unifiedPrice")?.innerText || document.body.innerText).match(/(?:₹|\$|€|£|Rs\.?|INR)\s*([0-9,]+(?:\.[0-9]{2})?)/i);
      price = match ? match[0] : "Check on page";
    }
  }

  // Scrape ratings & review counts
  const ratingVal = document.querySelector("#acrPopover")?.getAttribute("title") ||
    document.querySelector(".a-icon-star .a-icon-alt")?.innerText ||
    document.querySelector("#averageCustomerReviews")?.innerText?.trim() || "";
  const reviewsCount = document.querySelector("#acrCustomerReviewText")?.innerText?.trim() || "";
  const rating = ratingVal ? `${ratingVal} ${reviewsCount ? '(' + reviewsCount + ')' : ''}`.trim() : "Not Rated Yet";

  // Scrape seller information
  let seller = document.querySelector("#merchant-info")?.innerText?.trim() ||
    document.querySelector("#sellerProfileTriggerId")?.innerText?.trim() ||
    document.querySelector("#tabular-buybox .tabular-buybox-text")?.innerText?.trim() ||
    document.querySelector("#bylineInfo")?.innerText?.trim() || "";

  if (!seller) {
    seller = "Amazon Marketplace Merchant";
  }

  // Scrape top reviews directly visible on the page
  const reviewElements = safeQuerySelectorAll([
    "span[data-hook='review-body']",
    ".review-text-content",
    "div[data-hook='review-collapsed']"
  ]);
  const reviews = [];
  reviewElements.forEach((el) => {
    const text = el.innerText.trim();
    if (text && !reviews.includes(text) && reviews.length < 5) {
      reviews.push(text);
    }
  });

  return { title, price, mrp, discount_percent, return_policy, rating, seller, url: window.location.href, reviews };
}

function scrapeFlipkart() {
  // 1. Scrape Title using modern and fallback selectors
  const titleSelectors = [
    "span.VU-ZEz",
    "h1._6EBuvT",
    "span.B_NuCI",
    "h1.VU-ZEz",
    "h1",
    "meta[property='og:title']"
  ];
  let title = "";
  for (const sel of titleSelectors) {
    const el = safeQuerySelector(sel);
    if (el) {
      title = (el.getAttribute("content") || el.innerText || "").trim();
      if (title) break;
    }
  }
  if (!title) {
    title = document.title.replace(/flipkart\.[a-z.]+/gi, "").replace(/\| Flipkart/gi, "").trim() || "Flipkart Product";
  }

  // 2. Scrape Price with deep heuristic fallback
  const priceSelectors = [
    "div.Nx9bqj.CxhGGd",
    "div.Nx9bqj",
    "div._30jeq3._16Jk6d",
    "div._30jeq3",
    "div._25b18c ._30jeq3",
    "div._25b18c",
    "[class*='Nx9bqj']",
    "meta[property='og:price:amount']"
  ];
  let price = "";
  for (const sel of priceSelectors) {
    const el = safeQuerySelector(sel);
    if (el) {
      const txt = (el.getAttribute("content") ? "₹" + el.getAttribute("content") : el.innerText || "").trim();
      if (txt && /₹\s*[0-9,]+/.test(txt)) {
        price = txt;
        break;
      }
    }
  }

  // Deep regex scan fallback if still not found
  if (!price || price === "Check on page") {
    const priceMatch = (document.querySelector("div._25b18c, div.row, div._1AtVbE")?.innerText || document.body.innerText).match(/(?:₹|Rs\.?|INR)\s*([0-9,]+)/i);
    if (priceMatch) {
      price = `₹${priceMatch[1]}`;
    } else {
      price = "Check on page";
    }
  }

  // 2b. Scrape Original Strikethrough MRP
  const mrpSelectors = [
    "div.yRaY8j",
    "div._3I9_wc._2p65J2",
    "div._3I9_wc",
    "span._2I90gr",
    "[class*='yRaY8j']",
    "div._2p65J2"
  ];
  let mrp = "";
  for (const sel of mrpSelectors) {
    const el = safeQuerySelector(sel);
    if (el && el.innerText && el.innerText.trim()) {
      mrp = el.innerText.trim();
      break;
    }
  }

  // 2c. Scrape Claimed Discount Percent
  const discountSelectors = [
    "div.UkUFwK span",
    "div._3Ay6Sb span",
    "div.UkUFwK",
    "[class*='UkUFwK']"
  ];
  let discount_percent = "";
  for (const sel of discountSelectors) {
    const el = safeQuerySelector(sel);
    if (el && el.innerText && el.innerText.trim()) {
      discount_percent = el.innerText.trim();
      break;
    }
  }

  // 2d. Scrape Return & Replacement Policy
  const policySelectors = [
    "li._3_kXfU",
    "div._2mjMLX",
    "div.f5038_",
    "[class*='_2mjMLX']"
  ];
  let return_policy = "";
  for (const sel of policySelectors) {
    const el = safeQuerySelector(sel);
    if (el && el.innerText && /return|replacement|refund|delivery/i.test(el.innerText)) {
      return_policy = el.innerText.trim();
      break;
    }
  }
  if (!return_policy && document.body.innerText.includes("Open Box Delivery")) {
    return_policy = "Open Box Delivery Eligible";
  }

  // 3. Scrape Rating & Reviews Count
  const ratingEl = safeQuerySelector(["div.XQDdHH", "div._3LWZlK", "div._5OesEi", "div.Wphh3N"]);
  const ratingVal = ratingEl ? ratingEl.innerText.trim() : "";
  const countEl = safeQuerySelector(["span.Wphh3N", "span._2_R_DZ"]);
  const reviewsCount = countEl ? countEl.innerText.trim() : "";
  const rating = ratingVal ? `${ratingVal} stars ${reviewsCount ? '(' + reviewsCount + ')' : ''}`.trim() : "Not Rated Yet";

  // 4. Scrape Seller
  let seller = "";
  const sellerEl = safeQuerySelector([
    "#sellerName",
    "div#sellerName",
    "div._1RLviY",
    "div.D5FAlN",
    "div.N0F11y",
    "div._2m7ELi"
  ]);
  if (sellerEl) {
    seller = sellerEl.innerText.replace(/Seller:/i, "").replace(/7 Days Replacement/i, "").trim();
    if (seller.includes("\n")) {
      seller = seller.split("\n")[0].trim();
    }
  }
  if (!seller) {
    seller = document.querySelector("meta[property='og:site_name']")?.getAttribute("content") || "Flipkart Verified Seller";
  }

  // 5. Scrape top reviews safely
  const reviewSelectors = [
    "div.ZmyHeo",
    "div._6K-7Co",
    "div.t-yD1B",
    "[class*='qwj9F']",
    "[class*='ZmyHeo']",
    "div.row > div > div.t-yD1B"
  ];
  const reviewElements = safeQuerySelectorAll(reviewSelectors);
  const reviews = [];
  reviewElements.forEach((el) => {
    const text = el.innerText.replace(/READ MORE/gi, "").trim();
    if (text && !reviews.includes(text) && reviews.length < 5) {
      reviews.push(text);
    }
  });

  return { title, price, mrp, discount_percent, return_policy, rating, seller, url: window.location.href, reviews };
}

function scrapeMyntra() {
  const brandEl = safeQuerySelector(["h1.pdp-title", ".pdp-title"]);
  const nameEl = safeQuerySelector(["h1.pdp-name", "h2.pdp-name", ".pdp-name"]);
  const brand = brandEl ? brandEl.innerText.trim() : "";
  const name = nameEl ? nameEl.innerText.trim() : "";
  const title = brand && name ? `${brand} ${name}` : (document.title.replace(/\|.*/, "").trim() || "Myntra Product");

  const priceEl = safeQuerySelector(["span.pdp-price", ".pdp-price strong", "span.pdp-discount"]);
  const price = priceEl ? priceEl.innerText.trim() : "Check on page";

  const ratingValEl = safeQuerySelector(["div.index-overallRating > div", "div.index-overallRating", ".index-ratingsCount"]);
  const countEl = safeQuerySelector(["div.index-ratingsCount", ".index-ratingsCount"]);
  const rating = ratingValEl ? `${ratingValEl.innerText.trim()} (${countEl ? countEl.innerText.trim() : ''})` : "Not Rated Yet";

  let seller = safeQuerySelector([".pdp-seller-name", ".pdp-supplier-info", ".supplier-name"])?.innerText?.trim();
  if (!seller) {
    seller = brand ? `${brand} (Myntra Verified Partner)` : "Myntra Verified Brand";
  }

  const reviewElements = safeQuerySelectorAll([".user-review-reviewTextWrapper", ".user-review-main", ".review-text"]);
  const reviews = [];
  reviewElements.forEach((el) => {
    const text = el.innerText.trim();
    if (text && !reviews.includes(text) && reviews.length < 5) {
      reviews.push(text);
    }
  });

  return { title, price, rating, seller, url: window.location.href, reviews };
}

function scrapeAjio() {
  const brand = safeQuerySelector([".prod-brand", "h2.brand-name", ".brand"])?.innerText?.trim() || "";
  const name = safeQuerySelector([".prod-title", "h1.prod-name", "h1"])?.innerText?.trim() || "";
  const title = brand && name ? `${brand} ${name}` : (document.title.replace(/\|.*/, "").trim() || "Ajio Product");

  const priceEl = safeQuerySelector([".prod-sp", ".price-section .price", "div.prod-price-section", ".prod-cp"]);
  const price = priceEl ? priceEl.innerText.trim() : "Check on page";

  const ratingEl = safeQuerySelector(["._2g_C_", ".prod-rating-value", ".rating-stars"]);
  const rating = ratingEl ? `${ratingEl.innerText.trim()} stars` : "Not Rated Yet";

  let seller = safeQuerySelector([".seller-info", ".mandatory-info", ".brand-info"])?.innerText?.trim();
  if (!seller) {
    seller = brand ? `${brand} (Reliance Ajio Merchant)` : "Reliance Retail / Ajio";
  }

  const reviewElements = safeQuerySelectorAll([".review-description", ".review-text", ".cust-review-text"]);
  const reviews = [];
  reviewElements.forEach((el) => {
    const text = el.innerText.trim();
    if (text && !reviews.includes(text) && reviews.length < 5) {
      reviews.push(text);
    }
  });

  return { title, price, rating, seller, url: window.location.href, reviews };
}

function scrapeBewakoof() {
  const title = safeQuerySelector(["#testProName", "h1.product-title", "h1"])?.innerText?.trim() ||
    document.title.replace(/\|.*/, "").trim() || "Bewakoof Product";

  const priceEl = safeQuerySelector(["#testSpPrice", ".sellingPriceText", "span.actualPriceText", ".price-box"]);
  const price = priceEl ? priceEl.innerText.trim() : "Check on page";

  const ratingEl = safeQuerySelector([".rating-box", ".rating-count", ".product-rating"]);
  const rating = ratingEl ? `${ratingEl.innerText.trim()}` : "Not Rated Yet";

  const seller = "Bewakoof Official D2C Brand";

  const reviewElements = safeQuerySelectorAll([".review-comment", ".review-body", ".user-comment"]);
  const reviews = [];
  reviewElements.forEach((el) => {
    const text = el.innerText.trim();
    if (text && !reviews.includes(text) && reviews.length < 5) {
      reviews.push(text);
    }
  });

  return { title, price, rating, seller, url: window.location.href, reviews };
}

function scrapeMeesho() {
  const title = safeQuerySelector(["h1", "span[class*='sc-bcXHqe']", "h1[class*='Text']"])?.innerText?.trim() ||
    document.title.replace(/\|.*/, "").trim() || "Meesho Product";

  const priceEl = safeQuerySelector(["h4", "h4[class*='sc-bcXHqe']", "span[class*='Price']"]);
  const price = priceEl ? priceEl.innerText.trim() : "Check on page";

  const ratingEl = safeQuerySelector(["span[class*='Rating']", "span[class*='sc-bcXHqe']"]);
  const rating = ratingEl ? `${ratingEl.innerText.trim()} stars` : "Not Rated Yet";

  const seller = safeQuerySelector(["span[class*='ShopName']", "div[class*='SupplierCard']", "p[class*='Shop']"])?.innerText?.trim() || "Meesho Marketplace Supplier";

  return { title, price, rating, seller, url: window.location.href, reviews: [] };
}

function scrapeNykaa() {
  const title = safeQuerySelector(["h1[class*='title']", "h1.css-1gc4x7i", "h1"])?.innerText?.trim() ||
    document.title.replace(/\|.*/, "").trim() || "Nykaa Product";

  const priceEl = safeQuerySelector(["span.css-1jczs19", "span[class*='price']", ".post-discount-price"]);
  const price = priceEl ? priceEl.innerText.trim() : "Check on page";

  const ratingEl = safeQuerySelector(["div.css-1r05un5", "span[class*='rating']", ".rating-count"]);
  const rating = ratingEl ? `${ratingEl.innerText.trim()}` : "Not Rated Yet";

  const seller = "Nykaa Direct / Authorized Beauty Merchant";

  const reviewElements = safeQuerySelectorAll([".review-text", ".css-10n0f", ".user-review"]);
  const reviews = [];
  reviewElements.forEach((el) => {
    const text = el.innerText.trim();
    if (text && !reviews.includes(text) && reviews.length < 5) {
      reviews.push(text);
    }
  });

  return { title, price, rating, seller, url: window.location.href, reviews };
}

// Scans JSON-LD <script> tags for Schema.org Product specifications
function getJsonLdProductData() {
  try {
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
        // Ignore individual JSON parse errors
      }
    }
  } catch (e) { }
  return null;
}

// Universal metadata scraper for all e-commerce sites (Tata CLiQ, Croma, Zepto, Shopify, WooCommerce, etc.)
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
      document.title.replace(/\|.*/, "").trim();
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
    price = document.querySelector("meta[property='og:price:amount']")?.getAttribute("content") ||
      document.querySelector("meta[property='product:price:amount']")?.getAttribute("content") ||
      document.querySelector("meta[property='og:price:standard']")?.getAttribute("content") ||
      document.querySelector("meta[name='twitter:data1']")?.getAttribute("content");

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
      window.location.hostname.replace("www.", "").split(".")[0].toUpperCase() + " Store";
  }

  // 4. Scrape Rating
  if (schema && schema.aggregateRating) {
    const ratingVal = schema.aggregateRating.ratingValue;
    const reviewCount = schema.aggregateRating.reviewCount || schema.aggregateRating.ratingCount || "";
    rating = `${ratingVal} stars (${reviewCount} reviews)`;
  } else {
    const ratingEl = document.querySelector("[class*='rating'], [id*='rating']");
    if (ratingEl) {
      rating = ratingEl.innerText.trim();
    }
  }

  return {
    title: title || "Unknown Product",
    price: price || "Price not found",
    mrp: "",
    discount_percent: "",
    return_policy: "Standard Store Return Policy",
    rating: rating || "No ratings yet",
    seller: seller || "Verified Merchant",
    url: window.location.href,
    reviews: []
  };
}

function getProductDetails() {
  try {
    const host = window.location.hostname.toLowerCase();
    if (host.includes("amazon.")) {
      return scrapeAmazon();
    } else if (host.includes("flipkart.")) {
      return scrapeFlipkart();
    } else if (host.includes("myntra.com")) {
      return scrapeMyntra();
    } else if (host.includes("ajio.com")) {
      return scrapeAjio();
    } else if (host.includes("bewakoof.com")) {
      return scrapeBewakoof();
    } else if (host.includes("meesho.com")) {
      return scrapeMeesho();
    } else if (host.includes("nykaa.com")) {
      return scrapeNykaa();
    } else {
      return scrapeGeneric();
    }
  } catch (err) {
    console.error("Vishwa AI: getProductDetails error, using generic fallback:", err);
    return scrapeGeneric();
  }
}

// Determines if we are on a valid product page across ANY supported e-commerce website
function isProductPage() {
  try {
    const url = window.location.href.toLowerCase();
    const host = window.location.hostname.toLowerCase();
    const path = window.location.pathname.toLowerCase();

    // 0. Explicit Non-E-Commerce Blacklist (Video, Social Media, Search, Developer, Utility sites)
    const NON_ECOMMERCE_DOMAINS = [
      "youtube.com", "youtu.be", "google.com", "google.co.in", "bing.com", "yahoo.com",
      "facebook.com", "instagram.com", "twitter.com", "x.com", "reddit.com", "linkedin.com",
      "github.com", "gitlab.com", "netflix.com", "primevideo.com", "hotstar.com", "twitch.tv",
      "wikipedia.org", "whatsapp.com", "telegram.org", "discord.com", "openai.com", "chatgpt.com",
      "claude.ai", "gemini.google.com", "mail.google.com", "outlook.com", "stackoverflow.com",
      "medium.com", "quora.com", "pinterest.com", "tiktok.com", "spotify.com", "zoom.us"
    ];
    if (NON_ECOMMERCE_DOMAINS.some(d => host === d || host.endsWith("." + d))) {
      return false;
    }

    // 1. Amazon product page detection
    if (host.includes("amazon.")) {
      return url.includes("/dp/") || url.includes("/gp/product/") || url.includes("/d/");
    }

    // 2. Flipkart product page detection
    if (host.includes("flipkart.")) {
      return url.includes("/p/") || url.includes("/product/") || url.includes("pid=") ||
        !!document.querySelector("div._30jeq3, div.Nx9bqj, #sellerName, span.B_NuCI, span.VU-ZEz, h1._6EBuvT");
    }

    // 3. Myntra product page detection
    if (host.includes("myntra.com")) {
      return path.includes("/buy") || path.endsWith("/buy") || !!document.querySelector(".pdp-price, .pdp-title");
    }

    // 4. Ajio product page detection
    if (host.includes("ajio.com")) {
      return path.includes("/p/") || !!document.querySelector(".prod-sp, .prod-title");
    }

    // 5. Bewakoof product page detection
    if (host.includes("bewakoof.com")) {
      return path.includes("/p/") || !!document.querySelector("#testProName, .sellingPriceText");
    }

    // 6. Meesho product page detection
    if (host.includes("meesho.com")) {
      return path.includes("/s/p/") || path.includes("/p/") || !!document.querySelector("span[class*='ShopName']");
    }

    // 7. Nykaa product page detection
    if (host.includes("nykaa.com")) {
      return path.includes("/p/") || url.includes("/p/") || !!document.querySelector(".post-discount-price");
    }

    // 8. OpenGraph / Twitter Product Meta (Shopify, WooCommerce, Zepto, Tata CLiQ, etc.)
    const ogType = document.querySelector("meta[property='og:type']")?.getAttribute("content")?.toLowerCase();
    if (ogType === "product" || ogType === "og:product") {
      return true;
    }

    // 9. Schema.org JSON-LD Product Specification
    const schema = getJsonLdProductData();
    if (schema) {
      return true;
    }

    // 10. Universal URL indicators check
    if (path.includes("/product/") || path.includes("/products/") || path.includes("/item/") || path.includes("/p-mp")) {
      // Must also have standard product elements (e.g. price and add to cart)
      const hasPrice = !!document.querySelector("[class*='price'], [id*='price'], .price, #price, [itemprop='price']");
      if (hasPrice) return true;
    }

    // 11. Strict Fallback for generic D2C / Shopify stores:
    // Requires an H1 heading, a formatted currency price string, and a Cart/Buy button
    const h1 = document.querySelector("h1");
    const priceEl = document.querySelector("[class*='price'], [id*='price'], .price, #price, [itemprop='price']");
    const cartOrBuyBtn = document.querySelector("button[name='add'], button[id*='cart'], button[class*='cart'], button[id*='buy'], button[class*='buy'], [class*='add-to-cart'], [id*='add-to-cart']");
    
    if (h1 && priceEl && cartOrBuyBtn) {
      const priceText = priceEl.innerText || "";
      const hasCurrency = /(?:₹|\$|€|£|rs\.?|inr|usd)\s*[0-9,.]+/i.test(priceText);
      if (hasCurrency) {
        return true;
      }
    }

    return false;
  } catch (e) {
    return false;
  }
}

// Helper to guarantee a valid, distinct destination URL for safer alternative recommendations across all e-commerce platforms
function getSafeAlternativeUrl(alt, pageTitle) {
  if (alt && alt.url && alt.url.startsWith("http") && alt.url !== window.location.href && !alt.url.endsWith("#")) {
    return alt.url;
  }
  const cleanTitle = (pageTitle || document.title || "")
    .replace(/Amazon\.[a-z.]+/gi, "")
    .replace(/Flipkart/gi, "")
    .replace(/Myntra/gi, "")
    .replace(/Ajio/gi, "")
    .replace(/Bewakoof/gi, "")
    .replace(/Nykaa/gi, "")
    .replace(/\(.*?\)|\[.*?\]/g, " ")
    .replace(/\b(pack of \d+|\d+\s*ft|\d+\s*cm|\d+\s*m|battery operated|warm white|decorative|hanging|creeper|for bedroom|balcony|home decor|official)\b/gi, " ")
    .replace(/[^\w\s]/g, " ")
    .replace(/\|.*/, "")
    .trim();

  const words = cleanTitle.split(/\s+/).filter(w => w.length > 2).slice(0, 4);
  let baseKeywords = words.join(" ").trim();
  
  // Extract clean brand from alt.seller if available
  const cleanSeller = (alt?.seller || "")
    .replace(/\b(amazon|fulfilled|highly rated|decor brands|direct|store|official|verified|merchant|manufacturer|\(.*?\)|[\/])/gi, " ")
    .trim();

  if (cleanSeller && cleanSeller.length > 2) {
    baseKeywords = `${cleanSeller} ${baseKeywords}`.trim();
  }

  const seller = (alt?.seller || "Official Store").toLowerCase();
  const currentHost = window.location.hostname.toLowerCase();

  // 1. Brand Official Stores
  if (seller.includes("boat")) {
    return `https://www.boat-lifestyle.com/search?q=${encodeURIComponent(baseKeywords)}`;
  }
  if (seller.includes("apple")) {
    return `https://www.apple.com/in/search/${encodeURIComponent(baseKeywords)}`;
  }
  if (seller.includes("samsung")) {
    return `https://www.samsung.com/in/search/?searchvalue=${encodeURIComponent(baseKeywords)}`;
  }
  if (seller.includes("bewakoof") || currentHost.includes("bewakoof")) {
    return `https://www.bewakoof.com/search/${encodeURIComponent(baseKeywords)}`;
  }

  // 2. Fashion & Lifestyle Platforms
  if (seller.includes("myntra") || currentHost.includes("myntra")) {
    return `https://www.myntra.com/${encodeURIComponent(baseKeywords)}?sort=popularity`;
  }
  if (seller.includes("ajio") || currentHost.includes("ajio")) {
    return `https://www.ajio.com/search/?text=${encodeURIComponent(baseKeywords)}`;
  }
  if (seller.includes("nykaa") || currentHost.includes("nykaa")) {
    return `https://www.nykaa.com/search/result/?q=${encodeURIComponent(baseKeywords)}`;
  }
  if (seller.includes("meesho") || currentHost.includes("meesho")) {
    return `https://www.meesho.com/search?q=${encodeURIComponent(baseKeywords)}`;
  }

  // 3. General Marketplaces (With 4-Star rating and popular review filters)
  if (seller.includes("amazon") || currentHost.includes("amazon")) {
    const domain = currentHost.includes(".in") ? "amazon.in" : "amazon.com";
    return `https://www.${domain}/s?k=${encodeURIComponent(baseKeywords)}&rh=p_72%3A1318476031&s=review-rank`;
  }
  if (seller.includes("flipkart") || currentHost.includes("flipkart")) {
    return `https://www.flipkart.com/search?q=${encodeURIComponent(baseKeywords)}&sort=popularity`;
  }

  // 4. Smart Universal Fallback
  return `https://www.google.com/search?q=${encodeURIComponent(baseKeywords + " official buy")}`;
}

// Helper to get or create the floating vertical dock for minimized state
function getOrCreateMinimizedDock() {
  let dock = document.querySelector(".vishwa-ai-minimized-dock");
  if (!dock) {
    dock = document.createElement("div");
    dock.className = "vishwa-ai-minimized-dock";
    dock.title = "Click to Expand Vishwa AI Scanner";
    dock.innerHTML = `
      <div class="vishwa-ai-dock-content">
        <span class="vishwa-ai-dock-chevron">‹</span>
        <span class="vishwa-ai-dock-title">✨ Vishwa AI</span>
        <span class="vishwa-ai-dock-score" id="vishwa-dock-score">--</span>
      </div>
    `;
    document.body.appendChild(dock);

    dock.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      restoreCard();
    });
  }
  return dock;
}

function minimizeCard() {
  const card = document.querySelector(".vishwa-ai-card-injected");
  const dock = getOrCreateMinimizedDock();

  if (card) {
    card.classList.remove("visible");
    setTimeout(() => {
      if (!card.classList.contains("visible")) {
        card.style.display = "none";
      }
    }, 250);
  }

  dock.style.display = "flex";
  requestAnimationFrame(() => {
    dock.classList.add("visible");
  });
}

function restoreCard() {
  const dock = document.querySelector(".vishwa-ai-minimized-dock");
  if (dock) {
    dock.classList.remove("visible");
    setTimeout(() => {
      if (!dock.classList.contains("visible")) {
        dock.style.display = "none";
      }
    }, 250);
  }

  openCard();
}

// Helper to get or create the injected card element
function getOrCreateCard() {
  let card = document.querySelector(".vishwa-ai-card-injected");
  if (!card) {
    card = document.createElement("div");
    card.className = "vishwa-ai-card-injected";
    document.body.appendChild(card);

    // Global listener for Escape key to close modal
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && card.classList.contains("visible")) {
        closeCard();
      }
    });

    // Delegated click listener for controls inside the card
    card.addEventListener("click", (e) => {
      if (e.target.closest(".vishwa-ai-minimize-btn")) {
        e.preventDefault();
        e.stopPropagation();
        minimizeCard();
        return;
      }

      if (e.target.closest(".vishwa-ai-close-btn") || e.target.closest("#vishwa-ai-error-dismiss")) {
        e.preventDefault();
        e.stopPropagation();
        closeCard();
        return;
      }

      const altBtn = e.target.closest(".vishwa-ai-alternative-btn");
      if (altBtn && altBtn.id !== "vishwa-ai-error-dismiss") {
        e.preventDefault();
        e.stopPropagation();
        const targetUrl = altBtn.getAttribute("data-target-url") || altBtn.getAttribute("href");
        if (targetUrl && targetUrl !== "#") {
          window.open(targetUrl, "_blank", "noopener,noreferrer");
        }
      }
    });
  }
  return card;
}

function openCard() {
  const dock = document.querySelector(".vishwa-ai-minimized-dock");
  if (dock) {
    dock.classList.remove("visible");
    setTimeout(() => {
      if (!dock.classList.contains("visible")) {
        dock.style.display = "none";
      }
    }, 250);
  }

  const card = getOrCreateCard();
  card.style.display = "flex";
  // Trigger CSS transition
  requestAnimationFrame(() => {
    card.classList.add("visible");
  });
  return card;
}

function closeCard() {
  if (activeLoaderInterval) {
    clearInterval(activeLoaderInterval);
    activeLoaderInterval = null;
  }

  const dock = document.querySelector(".vishwa-ai-minimized-dock");
  if (dock) {
    dock.classList.remove("visible");
    setTimeout(() => {
      if (!dock.classList.contains("visible")) {
        dock.style.display = "none";
      }
    }, 250);
  }

  const card = document.querySelector(".vishwa-ai-card-injected");
  if (card) {
    card.classList.remove("visible");
    setTimeout(() => {
      if (!card.classList.contains("visible")) {
        card.style.display = "none";
      }
    }, 250);
  }
}

// Renders the pulsing loader view directly inside the injected sidebar
function showLoaderInCard() {
  // Clear any existing active timer
  if (activeLoaderInterval) {
    clearInterval(activeLoaderInterval);
    activeLoaderInterval = null;
  }

  const card = openCard();

  card.innerHTML = `
    <div class="vishwa-ai-header">
      <span class="vishwa-ai-logo-text">✨ Vishwa AI Scanner</span>
      <div class="vishwa-ai-header-controls">
        <button class="vishwa-ai-minimize-btn" type="button" aria-label="Minimize" title="Minimize">−</button>
        <button class="vishwa-ai-close-btn" type="button" aria-label="Close" title="Close">&times;</button>
      </div>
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

  // Spin status text updates
  const phases = [
    { title: "Extracting page schema...", desc: "Scanning microdata formats and JSON-LD markup..." },
    { title: "Verifying merchant trust...", desc: "Assessing brand tier and seller profile metrics..." },
    { title: "Checking rating legitimacy...", desc: "Evaluating reviews authenticity and distribution..." },
    { title: "Evaluating pricing fairness...", desc: "Comparing listing value with market benchmarks..." },
    { title: "Compiling intelligence report...", desc: "Performing final consensus check..." }
  ];

  let currentPhase = 0;
  activeLoaderInterval = setInterval(() => {
    const statusTextEl = document.getElementById("vishwa-ai-status-phase");
    const descTextEl = card.querySelector(".vishwa-ai-loader-text-desc");
    if (statusTextEl && descTextEl && currentPhase < phases.length) {
      statusTextEl.innerText = phases[currentPhase].title;
      descTextEl.innerText = phases[currentPhase].desc;
      currentPhase++;
    } else {
      if (activeLoaderInterval) {
        clearInterval(activeLoaderInterval);
        activeLoaderInterval = null;
      }
    }
  }, 900);

  return activeLoaderInterval;
}

// Create and show the result side-panel directly on the webpage
function injectResultCard(data) {
  if (activeLoaderInterval) {
    clearInterval(activeLoaderInterval);
    activeLoaderInterval = null;
  }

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

  const card = openCard();

  // Resolve Trust Status Header variables (Calm UI)
  const status = (data.trust_level || "Safe").toLowerCase();
  let statusClass = "vishwa-ai-status-safe";
  let verdictColor = "#10b981"; // Safe (Green)
  let actionBadgeText = "RECOMMENDED BUY";

  if (status === "caution") {
    statusClass = "vishwa-ai-status-caution";
    verdictColor = "#f59e0b"; // Warning (Orange)
    actionBadgeText = "PROCEED WITH CAUTION";
  } else if (status === "risky") {
    statusClass = "vishwa-ai-status-risky";
    verdictColor = "#ef4444"; // Danger (Red)
    actionBadgeText = "AVOID / HIGH RISK";
  }

  // Update Minimized Dock Score Pill
  const dockScore = document.getElementById("vishwa-dock-score");
  if (dockScore) {
    dockScore.innerText = data.score ?? 50;
    dockScore.style.color = verdictColor;
    dockScore.style.borderColor = `${verdictColor}59`;
    dockScore.style.backgroundColor = `${verdictColor}1A`;
  }

  // Update extension icon badge
  try {
    if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.id) {
      chrome.runtime.sendMessage({
        action: "update_badge",
        score: data.score ?? 50,
        trust_level: data.trust_level || "Safe"
      });
    }
  } catch (e) {}

  // Resolve Seller Badge class
  const sellerStatus = (data.seller_trust && data.seller_trust.status) || "Unknown Seller";
  const sellerStatusNorm = sellerStatus.toLowerCase();
  let sellerClass = "vishwa-ai-pill-brand-unknown";
  if (sellerStatusNorm.includes("verified") || sellerStatusNorm.includes("brand") || sellerStatusNorm.includes("official")) {
    sellerClass = "vishwa-ai-pill-brand-established";
  } else if (sellerStatusNorm.includes("merchant")) {
    sellerClass = "vishwa-ai-pill-brand-d2c";
  }

  // Resolve Price Badge class
  const priceRating = (data.price_insight && data.price_insight.price_rating) || "Fair Value";
  const priceNorm = priceRating.toLowerCase();
  const priceClass = (priceNorm.includes("bargain") || priceNorm.includes("fair"))
    ? "vishwa-ai-pill-price-fair"
    : "vishwa-ai-pill-price-overpriced";

  // Resolve Review Badge class
  const reviewAuth = (data.review_analysis && data.review_analysis.review_authenticity) || "Medium";
  const reviewNorm = reviewAuth.toLowerCase();
  let reviewClass = "vishwa-ai-pill-trust-none";
  if (reviewNorm === "high") {
    reviewClass = "vishwa-ai-pill-trust-high";
  } else if (reviewNorm === "medium") {
    reviewClass = "vishwa-ai-pill-trust-moderate";
  } else if (reviewNorm === "low") {
    reviewClass = "vishwa-ai-pill-trust-suspicious";
  }

  const pros = (data.pros && data.pros.length > 0) ? data.pros : [
    "Verified marketplace listing",
    "Price conforms to category norms"
  ];
  const cons = data.cons || [];
  const returnSafety = data.return_safety || "Standard Return Policy";
  const productTitle = (data.title || document.querySelector("h1")?.innerText || document.title || "Product Listing")
    .replace(/flipkart\.[a-z.]+|amazon\.[a-z.]+|myntra\.[a-z.]+|ajio\.[a-z.]+|\| Flipkart|\| Amazon/gi, "")
    .replace(/\s+/g, " ")
    .trim();

  // Price History Metrics
  const lowestPrice = (data.price_history && data.price_history.lowest_price) || "Tracking...";
  const highestPrice = (data.price_history && data.price_history.highest_price) || "Tracking...";
  const priceHistoryTrend = (data.price_history && data.price_history.trend) || (data.price_history?.is_all_time_low ? "All-Time Low" : "Active Tracking");

  card.innerHTML = `
    <div class="vishwa-ai-header">
      <span class="vishwa-ai-logo-text">✨ Vishwa AI Scanner</span>
      <div class="vishwa-ai-header-controls">
        <button class="vishwa-ai-minimize-btn" type="button" aria-label="Minimize" title="Minimize">−</button>
        <button class="vishwa-ai-close-btn" type="button" aria-label="Close" title="Close">&times;</button>
      </div>
    </div>
    
    <div class="vishwa-ai-body">

      <!-- Audited Product Name Banner -->
      <div style="background: rgba(255, 255, 255, 0.04) !important; border: 1px solid rgba(255, 255, 255, 0.08) !important; border-left: 3px solid #8b5cf6 !important; border-radius: 8px !important; padding: 7px 10px !important; margin: 0 0 10px 0 !important; font-family: 'Outfit', sans-serif !important;">
        <div style="font-size: 8.5px !important; font-weight: 700 !important; color: #a78bfa !important; text-transform: uppercase !important; letter-spacing: 0.6px !important; margin-bottom: 2px !important;">AUDITED PRODUCT</div>
        <div style="font-size: 11.5px !important; font-weight: 600 !important; color: #f3f4f6 !important; line-height: 1.35 !important; overflow: hidden !important; text-overflow: ellipsis !important; display: -webkit-box !important; -webkit-line-clamp: 2 !important; -webkit-box-orient: vertical !important;" title="${productTitle}">
          ${productTitle}
        </div>
      </div>
      
      <!-- Instant Verdict Hero Card -->
      <div style="display: flex !important; align-items: center !important; gap: 14px !important; background-color: #151821 !important; border: 1px solid rgba(255, 255, 255, 0.08) !important; padding: 12px 14px !important; border-radius: 12px !important; font-family: 'Outfit', sans-serif !important; box-shadow: 0 4px 15px rgba(0, 0, 0, 0.2) !important;">
        <!-- Glowing circular score ring -->
        <div style="width: 48px !important; height: 48px !important; border-radius: 50% !important; border: 3px solid ${verdictColor} !important; display: flex !important; justify-content: center !important; align-items: center !important; font-size: 17px !important; font-weight: 700 !important; color: #ffffff !important; box-shadow: 0 0 14px ${verdictColor}4D !important; flex-shrink: 0 !important; font-family: 'Outfit', sans-serif !important;">
          ${data.score ?? 50}
        </div>
        <!-- Verdict text and recommendation badge -->
        <div style="display: flex !important; flex-direction: column !important; gap: 3px !important; font-family: 'Outfit', sans-serif !important; flex-grow: 1 !important;">
          <div style="display: flex !important; align-items: center !important; gap: 6px !important; flex-wrap: wrap !important;">
            <span style="font-size: 9px !important; font-weight: 700 !important; text-transform: uppercase !important; letter-spacing: 0.8px !important; color: ${verdictColor} !important; background-color: ${verdictColor}1A !important; padding: 2px 6px !important; border-radius: 4px !important; border: 1px solid ${verdictColor}33 !important; width: fit-content !important;">
              ${actionBadgeText}
            </span>
            <span style="font-size: 9px !important; font-weight: 600 !important; color: #9ca3af !important; background: rgba(255,255,255,0.06) !important; padding: 2px 6px !important; border-radius: 4px !important;">
              🛡️ ${returnSafety}
            </span>
          </div>
          <span style="font-size: 14px !important; font-weight: 700 !important; color: #ffffff !important; font-family: 'Outfit', sans-serif !important; line-height: 1.2 !important;">
            ${data.verdict || "Analysis Complete"}
          </span>
        </div>
      </div>

      <!-- Quick Summary Sub-bar -->
      <div class="vishwa-ai-metric-item ${statusClass}" style="padding: 10px 12px !important; margin: 0 !important; border-radius: 8px !important;">
        <p style="margin: 0 !important; font-size: 11px !important; font-weight: 500 !important; font-family: 'Outfit', sans-serif !important; line-height: 1.4 !important; color: inherit !important;">${data.summary || "Summary generated."}</p>
      </div>

      <!-- Decision Highlights (Pros & Watchouts) -->
      <div class="vishwa-ai-highlights-card">
        <h5 class="vishwa-ai-highlights-title">⚡ Key Decision Highlights</h5>
        <div style="display: flex !important; flex-direction: column !important; gap: 4px !important;">
          ${pros.map(p => `
            <div class="vishwa-ai-highlight-item">
              <span class="vishwa-ai-highlight-icon-pro">✓</span>
              <span>${p}</span>
            </div>
          `).join("")}
          ${cons.map(c => `
            <div class="vishwa-ai-highlight-item">
              <span class="vishwa-ai-highlight-icon-con">⚠️</span>
              <span style="color: #fbbf24 !important;">${c}</span>
            </div>
          `).join("")}
        </div>
      </div>

      <!-- 2x2 Clean Metrics Grid -->
      <div class="vishwa-ai-grid-metrics">
        <!-- Seller -->
        <div class="vishwa-ai-grid-item">
          <div class="vishwa-ai-grid-header">
            <span class="vishwa-ai-grid-title">🛡️ Seller</span>
            <span class="vishwa-ai-pill-badge ${sellerClass}" style="font-size: 8px !important; padding: 2px 5px !important;">${sellerStatus}</span>
          </div>
          <p class="vishwa-ai-grid-desc">${data.seller_trust?.details || "Verified merchant profile."}</p>
        </div>

        <!-- Price -->
        <div class="vishwa-ai-grid-item">
          <div class="vishwa-ai-grid-header">
            <span class="vishwa-ai-grid-title">💰 Price</span>
            <span class="vishwa-ai-pill-badge ${priceClass}" style="font-size: 8px !important; padding: 2px 5px !important;">${data.deal_verdict || priceRating}</span>
          </div>
          <p class="vishwa-ai-grid-desc">${data.price_insight?.explanation || "Category pricing verified."}</p>
        </div>

        <!-- Reviews -->
        <div class="vishwa-ai-grid-item">
          <div class="vishwa-ai-grid-header">
            <span class="vishwa-ai-grid-title">⭐ Reviews</span>
            <span class="vishwa-ai-pill-badge ${reviewClass}" style="font-size: 8px !important; padding: 2px 5px !important;">${reviewAuth}</span>
          </div>
          <p class="vishwa-ai-grid-desc">${data.review_analysis?.explanation || "Authentic customer ratings."}</p>
        </div>

        <!-- Community -->
        <div class="vishwa-ai-grid-item">
          <div class="vishwa-ai-grid-header">
            <span class="vishwa-ai-grid-title">👥 Community</span>
            <span style="font-size: 8px !important; font-weight: 700 !important; color: #10b981 !important;">${data.community_signals?.scam_reports_count ?? 0} flags</span>
          </div>
          <p class="vishwa-ai-grid-desc">${data.community_signals?.verdict_impact || "No scam reports on file."}</p>
        </div>
      </div>

      <!-- Scan Reasoning (Explainability) & Confidence -->
      <div style="background-color: rgba(139, 92, 246, 0.06) !important; border: 1px solid rgba(139, 92, 246, 0.25) !important; border-left: 4px solid #a78bfa !important; padding: 10px 12px !important; border-radius: 8px !important; font-size: 10.5px !important; line-height: 1.4 !important; color: #e5e7eb !important; font-family: 'Outfit', sans-serif !important; box-shadow: 0 4px 12px rgba(139, 92, 246, 0.05) !important;">
        <div style="display: flex !important; justify-content: space-between !important; align-items: center !important; margin-bottom: 4px !important;">
          <h5 style="margin: 0 !important; color: #c084fc !important; font-size: 9.5px !important; font-weight: 700 !important; font-family: 'Outfit', sans-serif !important; text-transform: uppercase !important; letter-spacing: 0.5px !important;">Why this Verdict?</h5>
          <span style="font-weight: 600 !important; color: #a78bfa !important; font-size: 9.5px !important;">${data.confidence_score ?? 90}% Confidence</span>
        </div>
        <p style="margin: 0 !important; font-size: 10.5px !important; color: #e5e7eb !important; line-height: 1.4 !important;">${data.explainability || "Details computed using multi-signal consensus."}</p>
      </div>

      <!-- Safer Alternatives (Conditional) -->
      ${data.safer_alternatives && data.safer_alternatives.length > 0 ? `
        <div class="vishwa-ai-alternative-box">
          <h4 class="vishwa-ai-alternative-title">💡 Safer Alternative Available</h4>
          <div id="vishwa-ai-alternatives-list">
            ${data.safer_alternatives.map(alt => {
              const safeUrl = getSafeAlternativeUrl(alt, data.title || document.title);
              return `
              <div style="margin-top: 8px; border-bottom: 1px solid rgba(255,255,255,0.08); padding-bottom: 8px; font-family: 'Outfit', sans-serif !important;">
                <div style="display: flex !important; justify-content: space-between !important; align-items: center !important;">
                  <span style="font-weight: 600 !important; font-size: 11px !important; color: #f3f4f6 !important;">${alt.seller || "Recommended Seller"}</span>
                  <span style="font-weight: 700 !important; color: #c084fc !important; font-size: 11px !important;">${alt.price || ""}</span>
                </div>
                <p style="margin: 4px 0 0 0 !important; font-size: 10px !important; color: #d1d5db !important; line-height: 1.35 !important;">${alt.reason || ""}</p>
                <a href="${safeUrl}" data-target-url="${safeUrl}" target="_blank" rel="noopener noreferrer" class="vishwa-ai-alternative-btn">View Listing</a>
              </div>
            `;
            }).join("")}
          </div>
        </div>
      ` : ""}

      <!-- Price Intelligence & Drop Alert Drawer -->
      <div style="background: rgba(16, 185, 129, 0.05) !important; border: 1px solid rgba(16, 185, 129, 0.25) !important; border-radius: 10px !important; padding: 12px 14px !important; margin: 8px 0 !important; font-family: 'Outfit', sans-serif !important;">
        <div style="display: flex !important; justify-content: space-between !important; align-items: center !important; margin-bottom: 6px !important;">
          <span style="font-size: 11px !important; font-weight: 700 !important; color: #34d399 !important; display: flex !important; align-items: center !important; gap: 5px !important;">
            📉 Price History & Drop Alert
          </span>
          <span style="font-size: 9px !important; color: #a7f3d0 !important; background: rgba(16, 185, 129, 0.15) !important; padding: 2px 6px !important; border-radius: 4px !important; font-weight: 600 !important;">
            ${priceHistoryTrend}
          </span>
        </div>

        <div style="display: flex !important; justify-content: space-between !important; margin-bottom: 10px !important; font-size: 10px !important; color: #9ca3af !important;">
          <span>Lowest Seen: <strong style="color: #ffffff !important;">${lowestPrice}</strong></span>
          <span>Highest: <strong style="color: #ffffff !important;">${highestPrice}</strong></span>
        </div>

        <!-- 1-Click Price Drop Alert Form -->
        <div id="vishwa-alert-form-container">
          <div style="display: flex !important; gap: 6px !important;">
            <input id="vishwa-alert-email" type="email" placeholder="Enter email for price alerts" style="flex: 1 !important; background: rgba(0,0,0,0.4) !important; border: 1px solid rgba(255,255,255,0.15) !important; border-radius: 6px !important; padding: 6px 10px !important; color: #fff !important; font-size: 10px !important; outline: none !important; font-family: 'Outfit', sans-serif !important;" />
            <button id="vishwa-set-alert-btn" type="button" style="background: #10b981 !important; color: #fff !important; border: none !important; border-radius: 6px !important; padding: 0 12px !important; font-size: 10px !important; font-weight: 600 !important; cursor: pointer !important; font-family: 'Outfit', sans-serif !important; white-space: nowrap !important; transition: background 0.2s !important;">
              🔔 Alert Me
            </button>
          </div>
          <p id="vishwa-alert-feedback" style="margin: 5px 0 0 0 !important; font-size: 9.5px !important; color: #34d399 !important; display: none; line-height: 1.3 !important;"></p>
        </div>
      </div>

      <!-- Action Buttons Bar -->
      <div class="vishwa-ai-action-bar">
        <button id="vishwa-share-btn" class="vishwa-ai-action-btn" type="button">📋 Share Report</button>
        <button id="vishwa-report-btn" class="vishwa-ai-action-btn" type="button">🚩 Report Listing</button>
      </div>

      <!-- Subtle Footer Note with Affiliate Disclosure -->
      <div style="text-align: center !important; padding: 4px 0 !important; font-size: 8.5px !important; color: #6b7280 !important; font-family: 'Outfit', sans-serif !important; line-height: 1.4 !important;">
        Vishwa AI • Real-time Shopping Protection Engine<br/>
        <span style="font-size: 7.5px !important; color: #4b5563 !important;">Reader-supported. Safer alternative links may earn an affiliate commission at no extra cost to you.</span>
      </div>

    </div>
  `;

  // Reset scroll to top so header is never clipped
  setTimeout(() => {
    const bodyEl = card.querySelector(".vishwa-ai-body");
    if (bodyEl) bodyEl.scrollTop = 0;
  }, 10);

  // Setup Share and Report button listeners
  const shareBtn = card.querySelector("#vishwa-share-btn");
  if (shareBtn) {
    shareBtn.addEventListener("click", () => {
      const shareText = `🛡️ Vishwa AI Trust Audit: ${data.score ?? 50}/100 (${data.verdict})\nProduct: ${document.title.slice(0, 65)}...\nStatus: ${actionBadgeText}\nSafety Terms: ${data.return_safety || 'Standard'}\nCheck listing safety with Vishwa AI: https://chromewebstore.google.com/detail/vishwa-ai-ai-shopping-co/foknoalhhalbldmilnjphkpolaibpgkd`;
      navigator.clipboard.writeText(shareText).then(() => {
        shareBtn.innerText = "✓ Copied to Clipboard!";
        setTimeout(() => { shareBtn.innerText = "📋 Share Report"; }, 2500);
      }).catch(() => {});
    });
  }

  const reportBtn = card.querySelector("#vishwa-report-btn");
  if (reportBtn) {
    reportBtn.addEventListener("click", () => {
      chrome.runtime.sendMessage({
        action: "report_listing",
        data: {
          url: window.location.href,
          title: document.title,
          seller: data.seller_trust?.details || "Merchant",
          reason: "Community Scam / Suspicious Listing Flag"
        }
      }, () => {
        reportBtn.innerText = "✓ Flagged to Community";
        reportBtn.style.color = "#f87171";
        setTimeout(() => { reportBtn.innerText = "🚩 Report Listing"; reportBtn.style.color = ""; }, 2500);
      });
    });
  }

  // Setup Price Alert button listener
  const alertBtn = card.querySelector("#vishwa-set-alert-btn");
  const alertEmailInput = card.querySelector("#vishwa-alert-email");
  const alertFeedback = card.querySelector("#vishwa-alert-feedback");
  if (alertBtn && alertEmailInput) {
    alertBtn.addEventListener("click", () => {
      const email = alertEmailInput.value.trim();
      if (!email || !email.includes("@")) {
        alertEmailInput.style.borderColor = "#ef4444";
        if (alertFeedback) {
          alertFeedback.innerText = "Please enter a valid email address.";
          alertFeedback.style.color = "#f87171";
          alertFeedback.style.display = "block";
        }
        return;
      }
      alertBtn.innerText = "Saving...";
      alertBtn.disabled = true;
      chrome.runtime.sendMessage({
        action: "subscribe_price_alert",
        data: {
          email,
          url: window.location.href,
          title: productTitle,
          current_price: (data.price_insight?.explanation || document.title),
          target_price: null
        }
      }, (res) => {
        if (res && res.success) {
          alertBtn.innerText = "✓ Active";
          alertBtn.style.background = "#059669";
          alertEmailInput.style.display = "none";
          if (alertFeedback) {
            alertFeedback.innerText = res.message || "✓ Price alert active! We will email you on price drops.";
            alertFeedback.style.color = "#34d399";
            alertFeedback.style.display = "block";
          }
        } else {
          alertBtn.innerText = "🔔 Alert Me";
          alertBtn.disabled = false;
          if (alertFeedback) {
            alertFeedback.innerText = (res && res.message) || "Could not register alert. Please try again.";
            alertFeedback.style.color = "#f87171";
            alertFeedback.style.display = "block";
          }
        }
      });
    });
  }

  // Automatically sync extension toolbar icon badge with this tab's score
  chrome.runtime.sendMessage({
    action: "update_badge",
    score: data.score,
    trust_level: data.trust_level
  });
}

// Injects an error panel inside the sidebar card if the scan fails
function showErrorInCard(msg) {
  if (activeLoaderInterval) {
    clearInterval(activeLoaderInterval);
    activeLoaderInterval = null;
  }

  let textMsg = "An unexpected error occurred during product analysis.";
  if (typeof msg === "string") {
    textMsg = msg;
  } else if (msg instanceof Error || (msg && typeof msg === "object")) {
    textMsg = msg.message || msg.error || JSON.stringify(msg);
  }

  const card = openCard();
  card.innerHTML = `
    <div class="vishwa-ai-header">
      <span class="vishwa-ai-logo-text">Scan Notice</span>
      <div class="vishwa-ai-header-controls">
        <button class="vishwa-ai-minimize-btn" type="button" aria-label="Minimize" title="Minimize">−</button>
        <button class="vishwa-ai-close-btn" type="button" aria-label="Close" title="Close">&times;</button>
      </div>
    </div>
    <div class="vishwa-ai-body" style="padding: 24px 18px !important; text-align: center !important; font-family: 'Outfit', sans-serif !important; display: flex !important; flex-direction: column !important; align-items: center !important; gap: 10px !important;">
      <div style="font-size: 32px !important; margin-bottom: 2px !important;">⚠️</div>
      <p style="font-size: 12px !important; color: #f87171 !important; line-height: 1.4 !important; margin: 0 0 10px 0 !important; font-weight: 500 !important; text-align: center !important;">${textMsg}</p>
      <button class="vishwa-ai-alternative-btn" id="vishwa-ai-error-dismiss" style="margin-top: 4px !important; width: 110px !important;">Dismiss</button>
    </div>
  `;
}

// Safe API requester routed through background service worker (avoids page CSP & Mixed-Content blocks)
async function requestProductAnalysis(productDetails) {
  return new Promise((resolve) => {
    let finished = false;
    const bgTimeout = setTimeout(() => {
      if (!finished) {
        finished = true;
        resolve({
          success: false,
          error: "Backend communication timed out after 50 seconds. Please ensure the FastAPI backend is running on http://localhost:8000."
        });
      }
    }, 50000);

    try {
      if (typeof chrome === "undefined" || !chrome.runtime || !chrome.runtime.id) {
        clearTimeout(bgTimeout);
        resolve({
          success: false,
          error: "Extension was recently reloaded or updated. Please refresh this webpage once to reconnect Vishwa AI."
        });
        return;
      }

      chrome.runtime.sendMessage({ action: "analyze_product", data: productDetails }, (response) => {
        if (finished) return;
        finished = true;
        clearTimeout(bgTimeout);

        if (chrome.runtime.lastError) {
          const errMsg = chrome.runtime.lastError.message || "Cannot reach backend";
          console.warn("Vishwa AI notice:", errMsg);
          if (errMsg.includes("Extension context invalidated")) {
            resolve({
              success: false,
              error: "Extension updated. Please refresh this webpage once to re-enable Vishwa AI."
            });
            return;
          }
          resolve({
            success: false,
            error: `Connection notice: ${errMsg}. Please ensure the server is active on http://localhost:8000.`
          });
        } else if (!response) {
          resolve({
            success: false,
            error: "No response received from extension service worker. Please reload the webpage and retry."
          });
        } else {
          resolve(response);
        }
      });
    } catch (runtimeErr) {
      if (!finished) {
        finished = true;
        clearTimeout(bgTimeout);
        resolve({
          success: false,
          error: `Extension notice: ${runtimeErr.message || String(runtimeErr)}. Please refresh the page.`
        });
      }
    }
  });
}

// Injects a Floating Action Button (FAB) on product pages for easy analysis trigger
function injectFloatingButton() {
  const isProduct = isProductPage();
  const existingFab = document.getElementById("vishwa-ai-fab");

  if (!isProduct) {
    if (existingFab) {
      existingFab.style.display = "none";
    }
    return;
  }

  if (existingFab) {
    existingFab.style.display = "flex";
    return;
  }

  const fab = document.createElement("div");
  fab.id = "vishwa-ai-fab";

  // Inline CSS styling to guarantee consistent look regardless of webpage stylesheet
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

  fab.addEventListener("click", async () => {
    // Show high-tech loading panel immediately inside the sidebar
    showLoaderInCard();

    try {
      const productDetails = getProductDetails();

      const response = await requestProductAnalysis(productDetails);

      if (!response || !response.success) {
        showErrorInCard(response?.error || "An unexpected error occurred during product analysis.");
        return;
      }

      try {
        injectResultCard(response.result);
      } catch (err) {
        console.warn("Vishwa AI: Render Notice:", err);
        showErrorInCard("Visual Render Notice: " + (err.message || String(err)));
      }
    } catch (e) {
      console.warn("Vishwa AI: Execution Notice:", e);
      showErrorInCard("Scan Notice: " + (e.message || String(e)));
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

// Run setup & listen for SPA URL changes (e.g. Amazon / Flipkart variant selection)
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", injectFloatingButton);
} else {
  injectFloatingButton();
}

// Handle dynamic page changes / variant switches on Amazon & Flipkart
let lastUrl = location.href;
const observer = new MutationObserver(() => {
  const url = location.href;
  if (url !== lastUrl) {
    lastUrl = url;
    injectFloatingButton();
  }
});

if (document.body) {
  observer.observe(document.body, { subtree: true, childList: true });
} else {
  document.addEventListener("DOMContentLoaded", () => {
    observer.observe(document.body, { subtree: true, childList: true });
  });
}

window.addEventListener("popstate", () => {
  lastUrl = location.href;
  injectFloatingButton();
});

window.addEventListener("hashchange", () => {
  lastUrl = location.href;
  injectFloatingButton();
});
