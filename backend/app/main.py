import os
# pyrefly: ignore [missing-import]
import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
# pyrefly: ignore [missing-import]
from dotenv import load_dotenv

load_dotenv()

app = FastAPI(
    title="Vishwa AI Backend",
    description="Backend service for Vishwa AI (Project V) Chrome Extension",
    version="1.0.0"
)

# Configure CORS to allow chrome extension requests
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In development, allow all origins including Chrome extensions
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

from app.routes import router as analysis_router
app.include_router(analysis_router, prefix="/api")

from fastapi.responses import HTMLResponse

@app.get("/", response_class=HTMLResponse)
async def root():
    return """<!DOCTYPE html>
<html>
<head>
    <title>Vishwa AI - AI Shopping Co-Pilot</title>
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0d0f14; color: #f3f4f6; padding: 40px 20px; line-height: 1.6; max-width: 800px; margin: auto; }
        h1 { background: linear-gradient(135deg, #a78bfa, #8b5cf6); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
        .badge { background: rgba(16, 185, 129, 0.15); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.3); padding: 4px 10px; border-radius: 20px; font-weight: 600; font-size: 14px; }
        .card { background: #151821; border: 1px solid rgba(255,255,255,0.08); padding: 24px; border-radius: 12px; margin-top: 20px; }
        a { color: #a78bfa; text-decoration: none; }
        a:hover { text-decoration: underline; }
    </style>
</head>
<body>
    <h1>✨ Vishwa AI — AI Shopping Co-Pilot</h1>
    <span class="badge">● Cloud Engine Online (v1.0.0)</span>
    <div class="card">
        <p>Vishwa AI is an intelligent buying confidence engine that evaluates seller credibility, review authenticity, and price fairness across e-commerce stores.</p>
        <p><a href="/privacy">View Privacy Policy</a> | <a href="/support">Support & Feedback</a></p>
    </div>
</body>
</html>"""

@app.get("/privacy", response_class=HTMLResponse)
async def privacy_policy():
    return """<!DOCTYPE html>
<html>
<head>
    <title>Privacy Policy - Vishwa AI</title>
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0d0f14; color: #e5e7eb; padding: 40px 20px; line-height: 1.6; max-width: 800px; margin: auto; }
        h1, h2, h3 { color: #f3f4f6; }
        h1 { background: linear-gradient(135deg, #a78bfa, #8b5cf6); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
        .card { background: #151821; border: 1px solid rgba(255,255,255,0.08); padding: 24px; border-radius: 12px; margin-top: 20px; }
        a { color: #a78bfa; }
    </style>
</head>
<body>
    <h1>Privacy Policy for Vishwa AI</h1>
    <p><strong>Last Updated:</strong> August 25, 2026</p>
    <div class="card">
        <h2>1. Overview</h2>
        <p>Vishwa AI is an AI Shopping Co-Pilot browser extension designed to help online shoppers detect fake reviews, unverified third-party sellers, and artificial price markups.</p>

        <h2>2. Data Collection &amp; Usage</h2>
        <p>• <strong>No Personal Data:</strong> We do not collect, store, or transmit any personal identifiable information (PII), passwords, financial details, or user identities.<br>
        • <strong>Public Product Information:</strong> When you actively scan an item, Vishwa AI processes public product metadata (product title, listed price, seller name, public review snippets) solely to generate the real-time trust analysis score.<br>
        • <strong>Local Browser Storage:</strong> Product scan results are cached locally in your browser to deliver instant results on repeat visits. This data never leaves your device.</p>

        <h2>3. Third-Party Processing</h2>
        <p>Public product details are securely sent to our backend AI engine via encrypted HTTPS. Data is ephemeral and is never sold, shared, or used for targeted advertising.</p>

        <h2>4. Contact</h2>
        <p>For questions or support, please email: <a href="mailto:adityasharmaapril25@gmail.com">adityasharmaapril25@gmail.com</a></p>
    </div>
</body>
</html>"""

@app.get("/support", response_class=HTMLResponse)
async def support():
    return """<!DOCTYPE html>
<html>
<head>
    <title>Support - Vishwa AI</title>
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0d0f14; color: #e5e7eb; padding: 40px 20px; line-height: 1.6; max-width: 800px; margin: auto; }
        h1 { background: linear-gradient(135deg, #a78bfa, #8b5cf6); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
        .card { background: #151821; border: 1px solid rgba(255,255,255,0.08); padding: 24px; border-radius: 12px; margin-top: 20px; }
        a { color: #a78bfa; }
    </style>
</head>
<body>
    <h1>Vishwa AI Support &amp; Feedback</h1>
    <div class="card">
        <p>Need help with Vishwa AI or have feedback on our shopping trust engine?</p>
        <p>Contact our support team directly at: <a href="mailto:adityasharmaapril25@gmail.com">adityasharmaapril25@gmail.com</a></p>
    </div>
</body>
</html>"""

if __name__ == "__main__":
    port = int(os.getenv("PORT", 8000))
    # Run uvicorn server
    uvicorn.run("app.main:app", host="0.0.0.0", port=port, reload=True)
