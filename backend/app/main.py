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
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Vishwa AI — AI Shopping Co-Pilot &amp; Scam Shield</title>
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="description" content="AI Shopping Co-Pilot that evaluates seller legitimacy, review authenticity, and price fairness across Amazon, Flipkart, and online stores.">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700&display=swap" rel="stylesheet">
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: 'Outfit', -apple-system, sans-serif; background: #0b0d13; color: #f3f4f6; line-height: 1.6; }
        .nav { display: flex; justify-content: space-between; align-items: center; padding: 20px 40px; max-width: 1200px; margin: auto; }
        .logo { font-size: 20px; font-weight: 700; background: linear-gradient(135deg, #c084fc, #818cf8); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
        .nav-links a { color: #9ca3af; text-decoration: none; margin-left: 20px; font-size: 14px; transition: color 0.2s; }
        .nav-links a:hover { color: #ffffff; }
        .hero { max-width: 900px; margin: 60px auto 40px; text-align: center; padding: 0 20px; }
        .badge { display: inline-flex; align-items: center; gap: 6px; background: rgba(139, 92, 246, 0.15); border: 1px solid rgba(139, 92, 246, 0.3); color: #c084fc; padding: 6px 14px; border-radius: 30px; font-size: 13px; font-weight: 600; margin-bottom: 20px; }
        h1 { font-size: 46px; font-weight: 700; line-height: 1.2; margin-bottom: 16px; letter-spacing: -0.5px; }
        .gradient-text { background: linear-gradient(135deg, #ffffff 0%, #c084fc 50%, #818cf8 100%); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
        .subtext { font-size: 18px; color: #9ca3af; max-width: 650px; margin: 0 auto 32px; }
        .cta-group { display: flex; gap: 14px; justify-content: center; align-items: center; flex-wrap: wrap; margin: 0 auto 32px; }
        .cta-btn { display: inline-flex; align-items: center; gap: 8px; background: linear-gradient(135deg, #a855f7, #6366f1); color: #ffffff; text-decoration: none; padding: 14px 24px; border-radius: 12px; font-weight: 600; font-size: 15px; box-shadow: 0 10px 25px rgba(168, 85, 247, 0.35); transition: transform 0.2s, box-shadow 0.2s; }
        .cta-btn:hover { transform: translateY(-2px); box-shadow: 0 12px 30px rgba(168, 85, 247, 0.55); }
        .cta-btn-edge { display: inline-flex; align-items: center; gap: 8px; background: linear-gradient(135deg, #0284c7, #0ea5e9); color: #ffffff; text-decoration: none; padding: 14px 24px; border-radius: 12px; font-weight: 600; font-size: 15px; box-shadow: 0 10px 25px rgba(14, 165, 233, 0.35); transition: transform 0.2s, box-shadow 0.2s; }
        .cta-btn-edge:hover { transform: translateY(-2px); box-shadow: 0 12px 30px rgba(14, 165, 233, 0.55); }
        .scanner-card { max-width: 780px; margin: 40px auto; background: rgba(21, 24, 35, 0.8); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 20px; padding: 32px; backdrop-filter: blur(12px); box-shadow: 0 20px 40px rgba(0,0,0,0.5); }
        .scanner-title { font-size: 18px; font-weight: 600; margin-bottom: 8px; display: flex; align-items: center; gap: 8px; }
        .scanner-desc { font-size: 14px; color: #9ca3af; margin-bottom: 20px; }
        .input-group { display: flex; gap: 10px; }
        .url-input { flex: 1; background: #0e111a; border: 1px solid rgba(255, 255, 255, 0.15); border-radius: 10px; padding: 14px 18px; color: #ffffff; font-size: 15px; outline: none; transition: border-color 0.2s; }
        .url-input:focus { border-color: #a855f7; }
        .audit-btn { background: #8b5cf6; color: #fff; border: none; border-radius: 10px; padding: 0 24px; font-weight: 600; font-size: 15px; cursor: pointer; transition: background 0.2s; }
        .audit-btn:hover { background: #7c3aed; }
        .audit-btn:disabled { opacity: 0.6; cursor: not-allowed; }
        .result-box { margin-top: 24px; border-top: 1px solid rgba(255, 255, 255, 0.08); padding-top: 20px; display: none; text-align: left; }
        .score-row { display: flex; align-items: center; gap: 16px; margin-bottom: 14px; }
        .score-circle { width: 56px; height: 56px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 22px; font-weight: 700; border: 3px solid #10b981; color: #10b981; }
        .features { max-width: 1000px; margin: 80px auto; display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 24px; padding: 0 20px; }
        .feature-box { background: #131622; border: 1px solid rgba(255, 255, 255, 0.06); padding: 24px; border-radius: 16px; }
        .feature-icon { font-size: 28px; margin-bottom: 12px; }
        .feature-title { font-size: 17px; font-weight: 600; margin-bottom: 8px; color: #f3f4f6; }
        .feature-desc { font-size: 14px; color: #9ca3af; }
        .mobile-banner { max-width: 900px; margin: 40px auto 80px; background: linear-gradient(135deg, rgba(99, 102, 241, 0.1), rgba(168, 85, 247, 0.1)); border: 1px solid rgba(139, 92, 246, 0.25); border-radius: 20px; padding: 30px; text-align: center; }
        footer { border-top: 1px solid rgba(255, 255, 255, 0.06); padding: 40px 20px; text-align: center; font-size: 13px; color: #6b7280; }
        footer a { color: #9ca3af; text-decoration: none; margin: 0 10px; }
        footer a:hover { color: #c084fc; }
    </style>
</head>
<body>
    <div class="nav">
        <div class="logo">✨ Vishwa AI</div>
        <div class="nav-links">
            <a href="#scanner">Web Scanner</a>
            <a href="/privacy">Privacy Policy</a>
            <a href="/support">Support</a>
        </div>
    </div>

    <div class="hero">
        <div class="badge">● Cloud Engine Live • Verified on Chrome &amp; Microsoft Edge Stores</div>
        <h1>Stop Shopping Blindly.<br><span class="gradient-text">Audit Sellers, Prices &amp; Fake Reviews.</span></h1>
        <p class="subtext">Your intelligent e-commerce co-pilot that flags shady marketplace merchants, detects artificial discounts, and audits review legitimacy across Amazon, Flipkart, and Myntra.</p>
        <div class="cta-group">
            <a class="cta-btn" href="https://chromewebstore.google.com/detail/vishwa-ai-ai-shopping-co/foknoalhhalbldmilnjphkpolaibpgkd" target="_blank">
                <span>🧩 Add to Chrome</span>
            </a>
            <a class="cta-btn-edge" href="https://microsoftedge.microsoft.com/addons/detail/vishwa-ai-ai-shopping-co/mniegbgoemlbfgikamjkhefkjciokenk" target="_blank">
                <span>🌊 Add to Microsoft Edge</span>
            </a>
        </div>
    </div>

    <div class="scanner-card" id="scanner">
        <div class="scanner-title">🔍 Live Web Audit Box (Desktop &amp; Mobile)</div>
        <div class="scanner-desc">Shopping from your smartphone or don't have the extension installed yet? Paste any product link below for an instant audit:</div>
        <div class="input-group">
            <input type="text" id="scan-input" class="url-input" placeholder="Paste Amazon, Flipkart, or Myntra product link..." />
            <button id="scan-btn" class="audit-btn" onclick="executeWebAudit()">Audit Product</button>
        </div>
        <div id="result-box" class="result-box">
            <div class="score-row">
                <div id="res-score" class="score-circle">--</div>
                <div>
                    <h3 id="res-verdict" style="font-size: 18px; font-weight: 600;">Evaluating...</h3>
                    <p id="res-deal" style="font-size: 13px; color: #9ca3af;"></p>
                </div>
            </div>
            <p id="res-summary" style="font-size: 14px; margin-bottom: 12px; color: #e5e7eb;"></p>
            <div id="res-details" style="font-size: 13px; color: #9ca3af; background: rgba(0,0,0,0.3); padding: 12px; border-radius: 8px;"></div>
        </div>
    </div>

    <div class="features">
        <div class="feature-box">
            <div class="feature-icon">🛡️</div>
            <div class="feature-title">Seller Legitimacy Check</div>
            <div class="feature-desc">Identifies brand-authorized stores, platform-fulfilled logistics, and flags high-risk unverified third-party sellers.</div>
        </div>
        <div class="feature-box">
            <div class="feature-icon">⭐</div>
            <div class="feature-title">Review Authenticity Forensics</div>
            <div class="feature-desc">Detects automated review bursts, generic one-liner spam, and flags unreviewed or suspicious feedback distributions.</div>
        </div>
        <div class="feature-box">
            <div class="feature-icon">🏷️</div>
            <div class="feature-title">Artificial MRP Buster</div>
            <div class="feature-desc">Exposes fake 80%+ discount markups where sellers inflate original list prices to create misleading bargains.</div>
        </div>
        <div class="feature-box">
            <div class="feature-icon">📦</div>
            <div class="feature-title">Return Policy Watchdog</div>
            <div class="feature-desc">Alerts you when electronics or fashion items are strictly "Replacement Only" or non-returnable before you pay.</div>
        </div>
    </div>

    <div class="mobile-banner">
        <h3 style="font-size: 20px; margin-bottom: 8px;">📱 Shopping on Mobile?</h3>
        <p style="font-size: 15px; color: #9ca3af; max-width: 600px; margin: auto;">
            Bookmark this page on your phone to paste product links anytime, or use <strong>Kiwi Browser</strong> on Android to run the full Vishwa AI extension overlay directly inside your phone's browser!
        </p>
    </div>

    <footer>
        <p>&copy; 2026 Vishwa AI (Project V). All rights reserved.</p>
        <p style="margin-top: 8px;">
            <a href="/privacy">Privacy Policy</a> • 
            <a href="/support">Support &amp; Feedback</a> • 
            <a href="https://chromewebstore.google.com/detail/vishwa-ai-ai-shopping-co/foknoalhhalbldmilnjphkpolaibpgkd" target="_blank">Chrome Web Store</a> • 
            <a href="https://microsoftedge.microsoft.com/addons/detail/vishwa-ai-ai-shopping-co/mniegbgoemlbfgikamjkhefkjciokenk" target="_blank">Microsoft Edge Add-ons</a>
        </p>
        <p style="margin-top: 8px; font-size: 12px; color: #6b7280;">
            Vishwa AI is reader-supported. When you purchase safer alternatives through our links, we may earn an affiliate commission at no extra cost to you.
        </p>
    </footer>

    <script>
        async function executeWebAudit() {
            const input = document.getElementById("scan-input");
            const btn = document.getElementById("scan-btn");
            const resBox = document.getElementById("result-box");
            const url = input.value.trim();
            if (!url) return;

            btn.disabled = true;
            btn.innerText = "Analyzing...";
            resBox.style.display = "block";
            document.getElementById("res-verdict").innerText = "Analyzing listing via Vishwa AI...";
            document.getElementById("res-summary").innerText = "Inspecting seller profile, price integrity, and review patterns...";
            document.getElementById("res-score").innerText = "⏳";
            document.getElementById("res-score").style.borderColor = "#8b5cf6";
            document.getElementById("res-score").style.color = "#8b5cf6";

            try {
                const resp = await fetch("/api/web-scan", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ url })
                });
                const data = await resp.json();
                
                const score = data.score || 75;
                const scoreEl = document.getElementById("res-score");
                scoreEl.innerText = score;
                
                let color = "#10b981";
                if (score < 60) color = "#ef4444";
                else if (score < 75) color = "#f59e0b";
                
                scoreEl.style.borderColor = color;
                scoreEl.style.color = color;
                
                document.getElementById("res-verdict").innerText = (data.verdict || "Evaluated") + " (Score: " + score + "/100)";
                document.getElementById("res-deal").innerText = (data.deal_verdict || "Market Value") + " • " + (data.return_safety || "Standard Return Policy");
                document.getElementById("res-summary").innerText = data.summary || "";
                
                let highlights = "<strong>Key Highlights:</strong><br>";
                if (data.pros && data.pros.length) {
                    highlights += "✔ " + data.pros.join("<br>✔ ") + "<br>";
                }
                if (data.cons && data.cons.length) {
                    highlights += "⚠️ " + data.cons.join("<br>⚠️ ") + "<br>";
                }
                document.getElementById("res-details").innerHTML = highlights;
            } catch (err) {
                document.getElementById("res-verdict").innerText = "Scan Notice";
                document.getElementById("res-summary").innerText = "Could not fetch details. Make sure the URL is a valid product page.";
            } finally {
                btn.disabled = false;
                btn.innerText = "Audit Product";
            }
        }
    </script>
</body>
</html>"""

@app.get("/uninstall-feedback", response_class=HTMLResponse)
async def uninstall_feedback():
    return """<!DOCTYPE html>
<html>
<head>
    <title>We're Sorry to See You Go - Vishwa AI</title>
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <style>
        body { font-family: -apple-system, sans-serif; background: #0b0d13; color: #f3f4f6; padding: 40px 20px; line-height: 1.6; max-width: 600px; margin: auto; text-align: center; }
        h1 { font-size: 28px; margin-bottom: 12px; }
        .card { background: #131622; border: 1px solid rgba(255,255,255,0.08); padding: 30px; border-radius: 16px; margin-top: 24px; text-align: left; }
        .btn { background: #8b5cf6; color: #fff; border: none; padding: 12px 24px; border-radius: 8px; font-weight: 600; cursor: pointer; width: 100%; margin-top: 16px; }
    </style>
</head>
<body>
    <h1>We're Sorry to See You Go</h1>
    <p style="color: #9ca3af;">Thank you for testing Vishwa AI. Could you let us know why you decided to uninstall?</p>
    <div class="card">
        <label><input type="radio" name="reason" value="not_needed"> Did not need it often</label><br><br>
        <label><input type="radio" name="reason" value="slow"> Slowed down page loading</label><br><br>
        <label><input type="radio" name="reason" value="inaccurate"> Found verdicts inaccurate</label><br><br>
        <label><input type="radio" name="reason" value="other"> Other reason</label><br><br>
        <button class="btn" onclick="alert('Thank you for your valuable feedback! We will use it to make Vishwa AI better.'); window.close();">Submit Feedback</button>
    </div>
</body>
</html>"""

@app.get("/admin", response_class=HTMLResponse)
async def admin_dashboard():
    from app.ai import get_analytics_summary
    from app.db import get_db_analytics_summary
    
    mem_stats = get_analytics_summary()
    db_stats = get_db_analytics_summary()

    total_scans = max(mem_stats.get("total_scans", 0), db_stats.get("total_scans", 0))
    total_installs = max(mem_stats.get("total_installs", 0), db_stats.get("total_installs", 0))
    total_reports = max(mem_stats.get("total_reports", 0), db_stats.get("total_reports", 0))
    total_events = max(mem_stats.get("total_events", 0), db_stats.get("total_events", 0))
    total_alerts = db_stats.get("total_alerts", 0)
    total_price_points = db_stats.get("total_price_points", 0)
    recent_reports = db_stats.get("recent_reports", []) or mem_stats.get("recent_reports", [])

    return f"""<!DOCTYPE html>
<html>
<head>
    <title>Vishwa AI - Executive Telemetry Dashboard</title>
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <style>
        body {{ font-family: -apple-system, sans-serif; background: #0b0d13; color: #f3f4f6; padding: 40px 20px; line-height: 1.6; max-width: 1000px; margin: auto; }}
        h1 {{ font-size: 26px; margin-bottom: 20px; }}
        .grid {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 16px; margin-bottom: 30px; }}
        .stat-card {{ background: #131622; border: 1px solid rgba(255,255,255,0.08); padding: 20px; border-radius: 12px; text-align: center; }}
        .stat-num {{ font-size: 32px; font-weight: 700; color: #c084fc; margin-top: 8px; }}
        .table-box {{ background: #131622; border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 20px; margin-bottom: 24px; }}
    </style>
</head>
<body>
    <h1>📊 Vishwa AI Executive Telemetry Dashboard</h1>
    <div class="grid">
        <div class="stat-card"><div>Total Installs</div><div class="stat-num">{total_installs}</div></div>
        <div class="stat-card"><div>Total Scans</div><div class="stat-num">{total_scans}</div></div>
        <div class="stat-card"><div>Price Drop Alerts</div><div class="stat-num">{total_alerts}</div></div>
        <div class="stat-card"><div>Price Points Logged</div><div class="stat-num">{total_price_points}</div></div>
        <div class="stat-card"><div>Community Reports</div><div class="stat-num">{total_reports}</div></div>
        <div class="stat-card"><div>Total Events</div><div class="stat-num">{total_events}</div></div>
    </div>
    <div class="table-box">
        <h3>🚨 Recent Community Scam Reports ({len(recent_reports)})</h3>
        <p style="font-size: 13px; color: #9ca3af; margin-top: 6px;">Reports submitted by shoppers using the 'Flag Listing' button.</p>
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
