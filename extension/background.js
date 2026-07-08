// Background worker to relay API calls to the local FastAPI backend
// This bypasses CORS/CSP limits imposed on content scripts inside host pages.

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "check_backend_status") {
    fetch("http://localhost:8000/")
      .then(response => response.json())
      .then(data => {
        sendResponse({ online: true, data });
      })
      .catch(error => {
        sendResponse({ online: false, error: error.message });
      });
    return true; // Keep message channel open for async response
  }

  if (message.action === "analyze_product") {
    const backendUrl = "http://localhost:8000/api/analyze-product";
    
    fetch(backendUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(message.data)
    })
      .then(response => {
        if (!response.ok) {
          return response.text().then(text => {
            throw new Error(`Backend Error ${response.status}: ${text}`);
          });
        }
        return response.json();
      })
      .then(analysisResult => {
        sendResponse({ success: true, result: analysisResult });
      })
      .catch(error => {
        console.error("Backend communication failed:", error);
        sendResponse({ success: false, error: error.message });
      });
    return true; // Keep message channel open for async response
  }
});
