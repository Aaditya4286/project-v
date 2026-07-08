import sys
import os

# Add parent directory to path so app can be imported
sys.path.append(os.path.join(os.path.dirname(__file__)))

from app.ai import run_analysis

def test_mock_analysis():
    print("--- Testing Product Analysis (Mock Engine) ---")
    mock_title = "SuperFast Charger 100W, Renewed Generic Charger USB-C"
    mock_price = "$19.99"
    mock_rating = "3.2 out of 5 stars (150 reviews)"
    mock_seller = "Generic Store"
    mock_url = "https://www.amazon.com/dp/B0XXXXXXXX"
    
    # Temporarily force provider to use mock (ensure no keys exist or it will fallback)
    original_gemini = os.environ.get("GEMINI_API_KEY")
    original_openai = os.environ.get("OPENAI_API_KEY")
    
    if "GEMINI_API_KEY" in os.environ:
        del os.environ["GEMINI_API_KEY"]
    if "OPENAI_API_KEY" in os.environ:
        del os.environ["OPENAI_API_KEY"]
        
    try:
        response = run_analysis(
            title=mock_title,
            price=mock_price,
            rating=mock_rating,
            seller=mock_seller,
            url=mock_url
        )
        print("Mock response successful!")
        print(f"Score: {response.score}")
        print(f"Verdict: {response.verdict}")
        print(f"Summary: {response.summary}")
        print(f"Pros: {response.pros}")
        print(f"Cons: {response.cons}")
        print(f"Warning Flags: {response.warning_flags}")
        assert response.score < 80, "Expected a warning-flagged low score"
        print("✅ Mock tests PASSED.")
    except Exception as e:
        print(f"❌ Mock test FAILED with error: {e}")
        import traceback
        traceback.print_exc()
    finally:
        # Restore API keys
        if original_gemini:
            os.environ["GEMINI_API_KEY"] = original_gemini
        if original_openai:
            os.environ["OPENAI_API_KEY"] = original_openai

if __name__ == "__main__":
    test_mock_analysis()
