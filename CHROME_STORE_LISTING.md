# 🚀 Vishwa AI — Chrome Web Store Listing Copy & Metadata

This document contains everything you need to copy and paste directly into the **Chrome Web Store Developer Dashboard** (`https://chrome.google.com/webstore/devconsole`).

---

## 1. Store Metadata

- **Item Name**: `Vishwa AI - AI Shopping Co-Pilot`
- **Short Name**: `Vishwa AI`
- **Summary / Short Description (max 132 chars)**:  
  `Real-time AI shopping co-pilot that evaluates seller legitimacy, review authenticity, and price fairness across e-commerce stores.`
- **Category**: `Shopping`
- **Primary Language**: `English`
- **Pricing**: `Free`
- **Privacy Policy URL**:  
  `https://github.com/Aaditya4286/project-v/blob/main/PRIVACY_POLICY.md`

---

## 2. Detailed Description (Formatted for Store)

```markdown
🛍️ Shop Smarter and Safer with Vishwa AI — Your AI-Powered Shopping Co-Pilot!

Tired of fake reviews, suspicious third-party sellers, and inflated discounts? 
Vishwa AI acts as your real-time shopping guardian, analyzing product listings on Amazon, Flipkart, Myntra, Ajio, Bewakoof, Nykaa, and generic Shopify/WooCommerce stores with a single click.

---------------------------------------------------------
✨ KEY FEATURES & TRUST SIGNALS
---------------------------------------------------------

🛡️ 1. SELLER & MERCHANT LEGITIMACY
• Instantly detects whether a seller is an Authorized Brand Store, Platform-Fulfilled Retailer (e.g. Amazon Fulfilled, Flipkart Assured), or an unverified 3rd-party seller.

⭐ 2. AI REVIEW AUTHENTICITY CHECK
• Analyzes rating distributions and reviews to distinguish genuine buyer feedback from bot-generated or incentivized review spam.

💰 3. REAL PRICE INTELLIGENCE & DEAL VERIFICATION
• Evaluates true price value to alert you against artificial MRP markups and fake 70% off discount traps.

🛡️ 4. RETURN & POLICY SAFETY
• Highlights replacement windows, warranty coverage, and flags non-returnable product traps before you checkout.

⚡ 5. KEY DECISION HIGHLIGHTS
• Get concise Pros & Watchouts in seconds without scrolling through thousands of customer reviews.

💡 6. SAFER CURATED ALTERNATIVES
• If a product listing is risky or overpriced, Vishwa AI suggests highly rated, platform-verified alternatives.

---------------------------------------------------------
🌐 SUPPORTED E-COMMERCE STORES
---------------------------------------------------------
• Amazon (Amazon.in / Amazon.com)
• Flipkart
• Myntra
• Ajio
• Bewakoof
• Nykaa & Nykaa Fashion
• Meesho
• Any D2C Brand / Shopify / WooCommerce Store via Universal Schema.org

---------------------------------------------------------
🔒 PRIVACY FIRST
---------------------------------------------------------
• No account required.
• No personal data, passwords, or payment info collected.
• Analysis is run purely on public product page details.

Elevate your shopping experience today with Vishwa AI!
```

---

## 3. Single-Purpose & Permissions Justification (For Chrome Reviewers)

When asked in the dashboard:
- **Single Purpose Description**:  
  `Vishwa AI provides real-time e-commerce trust analysis, evaluating merchant credibility, review authenticity, and price fairness to help consumers make safer online purchases.`
- **Permission Justifications**:
  - `activeTab`: Used solely to read public product metadata (title, price, seller) on the currently active shopping page when the user initiates a scan.
  - `storage`: Used to cache analysis results locally in the browser to reduce redundant network requests and improve load performance.
  - `alarms`: Used to keep background service worker responsive during active user sessions.
  - `scripting`: Used to render the non-intrusive floating trust report card on e-commerce product pages.

---

## 4. Required Store Assets Checklist

- [x] **128x128 Icon**: `extension/icons/icon128.png`
- [x] **Extension Zip Package**: `vishwa-ai-extension.zip`
- [ ] **Screenshots (1280x800 or 640x400)**: Take 2-4 screenshots of Vishwa AI running on Amazon / Flipkart.
- [ ] **Small Promo Tile (440x280)**: Optional but recommended.
