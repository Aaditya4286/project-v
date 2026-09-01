import os
from PIL import Image, ImageDraw, ImageFont

def generate_assets():
    assets_dir = os.path.join(os.path.dirname(__file__), "extension", "assets")
    os.makedirs(assets_dir, exist_ok=True)

    # ----------------------------------------------------
    # 1. SCREENSHOT (1280 x 800)
    # ----------------------------------------------------
    img_ss = Image.new("RGB", (1280, 800), color="#0b0f19")
    draw_ss = ImageDraw.Draw(img_ss)

    # Top Navigation Header
    draw_ss.rectangle([(0, 0), (1280, 80)], fill="#111827")
    draw_ss.text((40, 28), "Vishwa AI — AI Shopping Co-Pilot & Scam Shield", fill="#c084fc")

    # Left Column: Product Audit Card
    draw_ss.rounded_rectangle([(40, 110), (620, 750)], radius=14, fill="#151821", outline="#374151", width=2)
    draw_ss.text((70, 140), "AUDITED PRODUCT: Wireless Active Noise Cancelling Headphones", fill="#9ca3af")
    
    # Verdict Ring Box
    draw_ss.rounded_rectangle([(70, 180), (590, 260)], radius=10, fill="#1e1b4b", outline="#8b5cf6", width=2)
    draw_ss.text((95, 205), "Score: 92 / 100", fill="#10b981")
    draw_ss.text((250, 205), "Verdict: Highly Recommended", fill="#ffffff")
    draw_ss.text((95, 235), "Status: Brand Verified Store  |  7-Day Hassle-Free Replacement", fill="#a78bfa")

    # Metrics
    draw_ss.text((70, 290), "KEY HIGHLIGHTS & TRUST SIGNALS:", fill="#ffffff")
    draw_ss.text((70, 330), "✔ Seller Credibility: Authorized Direct Brand Store (Safe)", fill="#34d399")
    draw_ss.text((70, 370), "✔ Fake MRP Check: Genuine Discount (No artificial inflation)", fill="#34d399")
    draw_ss.text((70, 410), "✔ Review Authenticity: 94% Verified High-Quality Buyer Feedback", fill="#34d399")
    draw_ss.text((70, 450), "✔ Return Terms: 7-Day Replacement Policy fully covered", fill="#34d399")

    # Right Column: Price History & Drop Alert
    draw_ss.rounded_rectangle([(650, 110), (1240, 750)], radius=14, fill="#151821", outline="#10b981", width=2)
    draw_ss.text((680, 140), "📉 PRICE HISTORY & INSTANT DROP ALERTS", fill="#34d399")
    
    draw_ss.rounded_rectangle([(680, 180), (1210, 260)], radius=10, fill="#064e3b", outline="#059669", width=1)
    draw_ss.text((710, 205), "Price Trend: All-Time Lowest Price", fill="#6ee7b7")
    draw_ss.text((710, 235), "Lowest Recorded: ₹1,299  |  Highest Recorded: ₹1,899", fill="#ffffff")

    draw_ss.text((680, 300), "1-Click Price Drop Notification System:", fill="#ffffff")
    draw_ss.rounded_rectangle([(680, 340), (1050, 395)], radius=8, fill="#0f172a", outline="#475569", width=1)
    draw_ss.text((700, 360), "shopper@example.com", fill="#94a3b8")
    draw_ss.rounded_rectangle([(1065, 340), (1210, 395)], radius=8, fill="#10b981")
    draw_ss.text((1090, 360), "🔔 Alert Me", fill="#ffffff")

    draw_ss.text((680, 430), "💡 Safer Alternative Recommendation:", fill="#c084fc")
    draw_ss.rounded_rectangle([(680, 460), (1210, 550)], radius=10, fill="#1e1b4b", outline="#8b5cf6", width=1)
    draw_ss.text((705, 480), "Official Brand Direct Store — ₹1,199 (Save ₹100)", fill="#ffffff")
    draw_ss.text((705, 515), "Why safer? Direct fulfillment with brand 1-year warranty", fill="#c084fc")

    ss_path = os.path.join(assets_dir, "screenshot_1280x800.png")
    img_ss.save(ss_path)
    print(f"Generated Screenshot: {ss_path}")

    # ----------------------------------------------------
    # 2. SMALL PROMOTIONAL TILE (440 x 280)
    # ----------------------------------------------------
    img_small = Image.new("RGB", (440, 280), color="#0b0f19")
    draw_sm = ImageDraw.Draw(img_small)
    draw_sm.rounded_rectangle([(12, 12), (428, 268)], radius=14, fill="#151821", outline="#8b5cf6", width=2)
    draw_sm.text((35, 40), "🛡️ Vishwa AI", fill="#ffffff")
    draw_sm.text((35, 80), "AI Shopping Co-Pilot & Scam Shield", fill="#a78bfa")
    draw_sm.text((35, 130), "✔ Fake MRP Buster", fill="#34d399")
    draw_sm.text((35, 165), "✔ Seller Trust Forensics", fill="#34d399")
    draw_sm.text((35, 200), "✔ Price Drop Alerts & Tracking", fill="#34d399")

    sm_path = os.path.join(assets_dir, "small_promo_440x280.png")
    img_small.save(sm_path)
    print(f"Generated Small Promo: {sm_path}")

    # ----------------------------------------------------
    # 3. LARGE PROMOTIONAL TILE (1400 x 560)
    # ----------------------------------------------------
    img_large = Image.new("RGB", (1400, 560), color="#0b0f19")
    draw_lg = ImageDraw.Draw(img_large)
    draw_lg.rounded_rectangle([(20, 20), (1380, 540)], radius=20, fill="#151821", outline="#8b5cf6", width=3)
    
    draw_lg.text((70, 70), "🛡️ Vishwa AI — Real-time AI Shopping Protection", fill="#ffffff")
    draw_lg.text((70, 130), "Shop with 100% confidence across Amazon & Flipkart", fill="#c084fc")

    draw_lg.rounded_rectangle([(70, 200), (450, 480)], radius=12, fill="#1e1b4b", outline="#374151", width=1)
    draw_lg.text((95, 230), "🔍 Seller Legitimacy", fill="#a78bfa")
    draw_lg.text((95, 280), "Instant verification of brand-", fill="#e5e7eb")
    draw_lg.text((95, 310), "authorized stores vs risky", fill="#e5e7eb")
    draw_lg.text((95, 340), "unverified third-party sellers.", fill="#e5e7eb")

    draw_lg.rounded_rectangle([(490, 200), (870, 480)], radius=12, fill="#1e1b4b", outline="#374151", width=1)
    draw_lg.text((515, 230), "🏷️ Fake MRP Buster", fill="#a78bfa")
    draw_lg.text((515, 280), "Exposes fake 80%+ discount", fill="#e5e7eb")
    draw_lg.text((515, 310), "markups where original list", fill="#e5e7eb")
    draw_lg.text((515, 340), "prices are inflated.", fill="#e5e7eb")

    draw_lg.rounded_rectangle([(910, 200), (1330, 480)], radius=12, fill="#064e3b", outline="#059669", width=1)
    draw_lg.text((935, 230), "📉 Price Drop Alerts", fill="#34d399")
    draw_lg.text((935, 280), "Persistent price tracking", fill="#e5e7eb")
    draw_lg.text((935, 310), "with 1-click email drop", fill="#e5e7eb")
    draw_lg.text((935, 340), "alerts to save money.", fill="#e5e7eb")

    lg_path = os.path.join(assets_dir, "large_promo_1400x560.png")
    img_large.save(lg_path)
    print(f"Generated Large Promo: {lg_path}")

if __name__ == "__main__":
    generate_assets()
