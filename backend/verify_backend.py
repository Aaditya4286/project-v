import sys
import os
import time
# pyrefly: ignore [missing-import]
from dotenv import load_dotenv

# Add parent directory to path so app can be imported
sys.path.append(os.path.join(os.path.dirname(__file__)))
load_dotenv(os.path.join(os.path.dirname(__file__), ".env"))

from app.ai import run_analysis, build_alternative_url

def test_alternative_url_builder():
    print("\n--- 1. Testing Alternative URL Builder ---")
    current_url = "https://www.amazon.in/dp/B07PR1CL3S"
    
    # Case A: Alternative on boAt
    url_boat = build_alternative_url("boAt Official Store", "boAt Rockerz 450 Bluetooth On Ear Headphones", current_url)
    print(f"boAt Store URL: {url_boat}")
    assert "boat-lifestyle.com" in url_boat, "Expected boAt store domain in URL"
    assert url_boat != current_url, "URL must not equal the current page URL"

    # Case B: Alternative on Amazon
    url_amazon = build_alternative_url("Amazon Direct / Appario", "Sony WH-1000XM5 Headphones", current_url)
    print(f"Amazon Search URL: {url_amazon}")
    assert "amazon.in/s?k=" in url_amazon, "Expected Amazon search query URL"

    # Case C: Generic Store Fallback
    url_gen = build_alternative_url("Authorized Brand Store", "Generic Wireless Earbuds", "https://mystore.com/p/123", raw_url="#")
    print(f"Generic Search URL: {url_gen}")
    assert "google.com/search" in url_gen, "Expected Google fallback search URL"
    assert "#" not in url_gen, "URL must not contain raw placeholder #"
    print("[SUCCESS] Alternative URL Builder tests PASSED.")

def test_whitelisted_official_domains():
    print("\n--- 2. Testing Whitelisted Official Domains ---")
    res = run_analysis(
        title="boAt Nirvana Ion ANC True Wireless Earbuds",
        price="₹2,499",
        rating="4.8 stars",
        seller="boAt Official",
        url="https://www.boat-lifestyle.com/products/nirvana-ion-anc"
    )
    print(f"Domain whitelist verdict: {res.verdict} (Score: {res.score})")
    assert res.score == 98, "Official domain must receive score 98"
    assert res.verdict == "Highly Recommended"
    assert res.safer_alternatives == [], "Official store must not suggest safer alternatives"
    print("[SUCCESS] Whitelisted Domain tests PASSED.")

def test_gemini_speed_and_accuracy():
    print("\n--- 3. Testing Gemini Speed & Analysis ---")
    gemini_key = os.environ.get("GEMINI_API_KEY")
    if not gemini_key:
        print("[SKIP] No GEMINI_API_KEY found in .env, skipping live AI test.")
        return

    sample_product = {
        "title": "boAt Rockerz 450 Bluetooth On Ear Headphones with Mic (Luscious Black)",
        "price": "₹1,499",
        "rating": "4.1 out of 5 stars (112,482 ratings)",
        "seller": "Appario Retail Private Ltd and Fulfilled by Amazon",
        "url": "https://www.amazon.in/dp/B07PR1CL3S",
        "reviews": [
            "Great battery life and sound quality for the price.",
            "Build quality is decent plastic but works well.",
            "Clear audio and fast bluetooth pairing."
        ]
    }

    # First run (Live API)
    t0 = time.time()
    res1 = run_analysis(**sample_product)
    t1 = time.time()
    latency1 = t1 - t0
    print(f"Live API Latency: {latency1:.2f}s")
    print(f"Score: {res1.score} | Verdict: {res1.verdict} | Trust: {res1.trust_level}")
    print(f"Seller status: {res1.seller_trust.status}")
    print(f"Summary: {res1.summary}")
    print(f"Safer alternatives count: {len(res1.safer_alternatives)}")
    assert latency1 < 15.0, f"Live Gemini API latency took {latency1:.2f}s, expected < 15.0s"
    assert res1.score >= 75, "Authentic listing from authorized seller must be scored Safe/Recommended"

    # Second run (Cache Hit)
    t2 = time.time()
    res2 = run_analysis(**sample_product)
    t3 = time.time()
    latency2 = t3 - t2
    print(f"Cache Hit Latency: {latency2*1000:.2f}ms")
    assert latency2 < 0.05, f"Cache latency took {latency2*1000:.2f}ms, expected < 50ms"
    assert res2.score == res1.score
    print("[SUCCESS] Gemini Speed & Accuracy tests PASSED.")

if __name__ == "__main__":
    test_alternative_url_builder()
    test_whitelisted_official_domains()
    test_gemini_speed_and_accuracy()
    print("\n==========================================")
    print("ALL PRODUCTION INTEGRATION TESTS PASSED!")
    print("==========================================")

