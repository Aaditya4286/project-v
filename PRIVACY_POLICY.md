# Privacy Policy for Vishwa AI (Project V)

*Last updated: August 25, 2026*

**Vishwa AI** ("we", "our", or "the extension") is an AI-powered Shopping Co-Pilot Chrome Extension designed to protect online shoppers by analyzing seller credibility, review authenticity, and price fairness on e-commerce product pages.

We are committed to user privacy and transparent data practices.

---

### 1. Data We Access and How We Use It

- **Product Page Context**: When you actively view or scan a product page on supported e-commerce websites (e.g., Amazon, Flipkart, Myntra, Ajio, Bewakoof, Nykaa, etc.), Vishwa AI reads public product metadata visible on the page (Title, Price, Seller Name, Customer Review snippets). This data is used solely to generate real-time trust analysis, detect fake reviews, and evaluate price integrity.
- **No Personal Data Collected**: Vishwa AI does **NOT** collect, store, or transmit any personal identifiable information (PII), payment card details, passwords, search histories, or private account data.
- **Local Browser Storage**: Scan results are cached locally in your browser (`chrome.storage.local`) to provide instant sub-millisecond responses on repeated visits and reduce unnecessary network requests. This data never leaves your device.

---

### 2. Permissions Explained

- `activeTab`: Used to read public product details only on the shopping tab you are currently viewing when you click to scan.
- `storage`: Used to cache analysis results locally in your browser for speed.
- `alarms`: Used to maintain service worker responsiveness for fast analysis.
- `scripting`: Used to inject the floating trust report UI on supported e-commerce store pages.

---

### 3. Third-Party Services & AI Processing

Public product metadata is sent securely over encrypted HTTPS to our backend AI engine (powered by Google Gemini API) solely for real-time analysis. The data is ephemeral, is not used for advertising, and is not sold or shared with any data brokers.

---

### 4. Data Security

All communications between the extension and backend servers use industry-standard HTTPS/TLS encryption.

---

### 5. Contact Us

If you have any questions or feedback regarding this Privacy Policy, you can open an issue or reach out via our GitHub repository:
[https://github.com/Aaditya4286/project-v](https://github.com/Aaditya4286/project-v)
