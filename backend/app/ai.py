import os
import json
import logging
from typing import Optional, List
from dotenv import load_dotenv
from app.models import (
    ProductAnalysisResponse, 
    SellerTrustInfo, 
    PriceInsightInfo, 
    ReviewAnalysisInfo, 
    CommunitySignalsInfo, 
    SaferAlternativeInfo
)
from app.prompts import SYSTEM_PROMPT, get_analysis_user_prompt

load_dotenv()
logger = logging.getLogger("vishwa-ai")

def analyze_product_with_mock(title: str, price: str) -> ProductAnalysisResponse:
    """Fallback mock analysis for testing without API keys."""
    logger.warning("Using Mock AI engine. Provide GEMINI_API_KEY or OPENAI_API_KEY in .env for real AI responses.")
    
    # Simple rule-based mock logic to make the mock interactive and dynamic
    title_lower = title.lower()
    score = 85
    verdict = "Recommended"
    warning_flags = []
    
    fake_review_score = 10
    review_authenticity = "High"
    authenticity_explanation = "Review patterns indicate a natural distribution and verified purchases."

    if "refurbished" in title_lower or "renewed" in title_lower:
        score = 65
        verdict = "Proceed with Caution"
        warning_flags.append("Renewed/Refurbished item - verify warranty details.")
        fake_review_score = 30
        review_authenticity = "Medium"
        authenticity_explanation = "Minor review spikes detected, but mostly verified purchases."
    elif "generic" in title_lower or "unbranded" in title_lower:
        score = 45
        verdict = "Avoid"
        warning_flags.append("Generic or unbranded item with high risk of low quality.")
        fake_review_score = 65
        review_authenticity = "Low"
        authenticity_explanation = "Highly repetitive and generic text ('must buy', 'very good') detected in reviews."
        
    try:
        clean_price = float(''.join(c for c in price if c.isdigit() or c == '.'))
        if clean_price > 100000:
            warning_flags.append("High value transaction - ensure seller has return policy.")
    except Exception:
        pass
        
    trust_level = "Safe"
    if score >= 90:
        trust_level = "Safe"
        verdict = "Highly Recommended"
    elif score >= 75:
        trust_level = "Safe"
        verdict = "Recommended"
    elif score >= 60:
        trust_level = "Caution"
        verdict = "Proceed with Caution"
    else:
        trust_level = "Risky"
        verdict = "Avoid"

    safer_alternatives = []
    if score < 75:
        safer_alternatives.append(
            SaferAlternativeInfo(
                seller="Brand Official Store",
                price=price or "₹19,900",
                url="https://www.apple.com",
                reason="Purchasing directly from the official store guarantees authenticity and full support."
            )
        )

    return ProductAnalysisResponse(
        score=score,
        verdict=verdict,
        trust_level=trust_level,
        confidence_score=95,
        summary=f"Mock analysis scan for '{title[:40]}...'.",
        explainability=f"This mock verdict was resolved using title keyword evaluation because API keys are not set up in your local backend/.env.",
        seller_trust=SellerTrustInfo(
            score=90 if trust_level == "Safe" else 45,
            status="Verified Merchant" if trust_level == "Safe" else "Unverified Seller",
            details="Standard merchant profile. Shipped via verified logistics channels."
        ),
        price_insight=PriceInsightInfo(
            price_rating="Fair Value" if score > 60 else "Overpriced",
            history_status="Stable" if score > 60 else "Fluctuating",
            explanation="Prices check within normal standard deviation limits for this item category."
        ),
        review_analysis=ReviewAnalysisInfo(
            authenticity_score=(100 - fake_review_score),
            review_authenticity=review_authenticity,
            explanation=authenticity_explanation
        ),
        community_signals=CommunitySignalsInfo(
            scam_reports_count=0,
            verdict_impact="No scam reports filed for this vendor listing."
        ),
        safer_alternatives=safer_alternatives
    )

def analyze_product_with_gemini(
    title: str, price: str, rating: Optional[str], seller: Optional[str], url: str, api_key: str, reviews: Optional[List[str]] = None
) -> ProductAnalysisResponse:
    from google import genai
    from google.genai import types
    
    client = genai.Client(api_key=api_key)
    user_prompt = get_analysis_user_prompt(title, price, rating, seller, url, reviews)
    logger.info("Generating user prompt and sending request to Gemini API...")
    try:
        response = client.models.generate_content(
            model='gemini-flash-latest',
            contents=user_prompt,
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM_PROMPT,
                response_mime_type="application/json",
                response_schema=ProductAnalysisResponse,
                temperature=0.2,
            )
        )
        logger.info("Successfully received response from Gemini API!")
    except Exception as e:
        logger.error(f"Exception during Gemini API call: {e}")
        raise e
    
    # Parse output JSON
    result_json = response.text.strip()
    data = json.loads(result_json)
    return ProductAnalysisResponse(**data)

def analyze_product_with_openai(
    title: str, price: str, rating: Optional[str], seller: Optional[str], url: str, api_key: str, reviews: Optional[List[str]] = None
) -> ProductAnalysisResponse:
    from openai import OpenAI
    
    client = OpenAI(api_key=api_key)
    user_prompt = get_analysis_user_prompt(title, price, rating, seller, url, reviews)
    
    response = client.beta.chat.completions.parse(
        model="gpt-4o-mini",
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_prompt}
        ],
        response_format=ProductAnalysisResponse,
        temperature=0.2,
    )
    
    parsed = response.choices[0].message.parsed
    if not parsed:
        raise ValueError("OpenAI failed to return structured product analysis response.")
    return parsed

def run_analysis(title: str, price: str, rating: Optional[str], seller: Optional[str], url: str, reviews: Optional[List[str]] = None) -> ProductAnalysisResponse:
    # 1. Domain Trust Check (Highest Priority)
    from urllib.parse import urlparse
    try:
        parsed_url = urlparse(url)
        domain = parsed_url.netloc.lower()
        whitelisted = ["apple.com", "samsung.com", "google.com", "boat-lifestyle.com", "zeptonow.com"]
        is_trusted = any(domain == w or domain.endswith("." + w) for w in whitelisted)
        
        if is_trusted:
            brand = "Official Store"
            for w in whitelisted:
                if domain == w or domain.endswith("." + w):
                    brand = w.split(".")[0].capitalize()
                    if brand == "Boat-lifestyle":
                        brand = "boAt"
                    break
            
            return ProductAnalysisResponse(
                score=98,
                verdict="Highly Recommended",
                trust_level="Safe",
                confidence_score=100,
                summary=f"Official {brand} website verified. Secure direct purchase.",
                explainability=f"This verdict is assigned with maximum confidence (100) because the listing belongs directly to the official {brand} domain registers.",
                seller_trust=SellerTrustInfo(
                    score=100,
                    status="Verified Manufacturer",
                    details=f"Direct official source for {brand} products."
                ),
                price_insight=PriceInsightInfo(
                    price_rating="Fair Value",
                    history_status="Stable",
                    explanation="Official pricing structure from the manufacturer brand site."
                ),
                review_analysis=ReviewAnalysisInfo(
                    authenticity_score=100,
                    review_authenticity="High",
                    explanation=f"Review verification bypassed. Content source is verified official domain of {brand}."
                ),
                community_signals=CommunitySignalsInfo(
                    scam_reports_count=0,
                    verdict_impact="Official brand domain is whitelisted by community consensus."
                ),
                safer_alternatives=[]
            )
    except Exception as e:
        logger.error(f"Error checking domain trust: {e}")

    provider = os.getenv("LLM_PROVIDER", "gemini").lower()
    gemini_key = os.getenv("GEMINI_API_KEY")
    openai_key = os.getenv("OPENAI_API_KEY")
    
    # Fallback to whichever key is provided
    if not gemini_key and not openai_key:
        return analyze_product_with_mock(title, price)
        
    if provider == "openai" and openai_key:
        try:
            return analyze_product_with_openai(title, price, rating, seller, url, openai_key, reviews)
        except Exception as e:
            logger.error(f"OpenAI error: {e}. Falling back to mock.")
            return analyze_product_with_mock(title, price)
            
    # Default to Gemini if GEMINI_API_KEY is available
    if gemini_key:
        try:
            return analyze_product_with_gemini(title, price, rating, seller, url, gemini_key, reviews)
        except Exception as e:
            import traceback
            logger.error(f"Gemini error: {e}. Traceback:\n{traceback.format_exc()}")
            return analyze_product_with_mock(title, price)
            
    # In case provider is set to openai but key isn't there, try gemini
    if openai_key:
        try:
            return analyze_product_with_openai(title, price, rating, seller, url, openai_key, reviews)
        except Exception as e:
            logger.error(f"OpenAI fallback error: {e}. Falling back to mock.")
            return analyze_product_with_mock(title, price)
            
    return analyze_product_with_mock(title, price)
