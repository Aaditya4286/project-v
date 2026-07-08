document.addEventListener("DOMContentLoaded", () => {
  const statusDot = document.getElementById("backend-status-dot");
  const statusText = document.getElementById("backend-status-text");
  const analyzeBtn = document.getElementById("analyze-btn");
  const resultsPanel = document.getElementById("results-panel");
  const errorPanel = document.getElementById("error-panel");
  const errorMessage = document.getElementById("error-message");

  const scoreValue = document.getElementById("score-value");
  const verdictValue = document.getElementById("verdict-value");
  const summaryText = document.getElementById("summary-text");
  const prosList = document.getElementById("pros-list");
  const consList = document.getElementById("cons-list");
  const warningsContainer = document.getElementById("warnings-container");
  const warningsList = document.getElementById("warnings-list");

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
    analyzeBtn.innerText = "Analyzing Page...";
    analyzeBtn.disabled = true;

    try {
      // Get current active tab
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab) {
        throw new Error("No active tab found.");
      }

      // Check if page matches Amazon or Flipkart
      const url = tab.url;
      const isAmazon = url.includes("amazon.com") || url.includes("amazon.in");
      const isFlipkart = url.includes("flipkart.com");

      if (!isAmazon && !isFlipkart) {
        throw new Error("Please open an Amazon or Flipkart product page to analyze.");
      }

      // Send request to content.js in active tab to scrape page
      chrome.tabs.sendMessage(tab.id, { action: "scrape_product_details" }, (scrapeRes) => {
        if (chrome.runtime.lastError || !scrapeRes || !scrapeRes.success) {
          console.error("Scrape response failure:", chrome.runtime.lastError);
          showError("Could not scrape page details. Please refresh the page and try again.");
          return;
        }

        const productData = scrapeRes.data;

        // Ask background.js to hit backend
        chrome.runtime.sendMessage(
          { action: "analyze_product", data: productData },
          (analysisRes) => {
            if (chrome.runtime.lastError || !analysisRes) {
              showError("Failed to communicate with analysis service.");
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
    analyzeBtn.innerText = "Analyze Current Page";
    analyzeBtn.disabled = false;
    errorMessage.innerText = msg;
    errorPanel.classList.remove("hidden");
    resultsPanel.classList.add("hidden");
  }

  function displayResults(data) {
    analyzeBtn.innerText = "Analyze Current Page";
    analyzeBtn.disabled = false;
    errorPanel.classList.add("hidden");
    resultsPanel.classList.remove("hidden");

    // Score and Verdict styling
    scoreValue.innerText = data.score;
    verdictValue.innerText = data.verdict;
    
    // Reset colors
    verdictValue.className = "verdict-text";
    if (data.score >= 80) {
      verdictValue.classList.add("text-success");
    } else if (data.score >= 50) {
      verdictValue.classList.add("text-warning");
    } else {
      verdictValue.classList.add("text-danger");
    }

    summaryText.innerText = data.summary;

    // Pros
    prosList.innerHTML = "";
    if (data.pros && data.pros.length > 0) {
      data.pros.forEach(pro => {
        const li = document.createElement("li");
        li.innerText = pro;
        prosList.appendChild(li);
      });
    } else {
      prosList.innerHTML = "<li>No specific pros listed.</li>";
    }

    // Cons
    consList.innerHTML = "";
    if (data.cons && data.cons.length > 0) {
      data.cons.forEach(con => {
        const li = document.createElement("li");
        li.innerText = con;
        consList.appendChild(li);
      });
    } else {
      consList.innerHTML = "<li>No specific cons listed.</li>";
    }

    // Warnings
    warningsList.innerHTML = "";
    if (data.warning_flags && data.warning_flags.length > 0) {
      warningsContainer.classList.remove("hidden");
      data.warning_flags.forEach(flag => {
        const li = document.createElement("li");
        li.innerText = flag;
        warningsList.appendChild(li);
      });
    } else {
      warningsContainer.classList.add("hidden");
    }
  }
});
