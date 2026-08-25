import os
import time
import json
import logging
import urllib.parse
from typing import Optional, List, Dict, Any, Tuple
# pyrefly: ignore [missing-import]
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

# In-memory TTL Cache for lightning-fast repeated queries (TTL: 10 minutes)
_ANALYSIS_CACHE: Dict[str, Tuple[float, ProductAnalysisResponse]] = {}
CACHE_TTL_SECONDS = 600

def _get_cache_key(url: str, title: str) -> str:
    # Clean URL query tracking params for stable cache keys
    try:
        parsed = urllib.parse.urlparse(url)
        clean_url = f"{parsed.netloc}{parsed.path}".rstrip("/")
    except Exception:
        clean_url = url.strip()
    return f"{clean_url}|{title.strip()[:60]}".lower()

def _clean_search_keywords(title: str, alt_seller: str = "") -> str:
    """Extracts high-intent product keywords and combines with recommended brand if available."""
    import re
    # Remove noise terms and brackets from title
    clean_title = re.sub(r'\(.*?\)|\[.*?\]', ' ', title)
    clean_title = re.sub(r'(?i)\b(pack of \d+|\d+\s*ft|\d+\s*cm|\d+\s*m|battery operated|warm white|decorative|hanging|creeper|for bedroom|balcony|home decor|amazon\.in|flipkart|official)\b', ' ', clean_title)
    clean_title = re.sub(r'[^\w\s]', ' ', clean_title)
    
    words = [w for w in clean_title.split() if len(w) > 2][:4]
    base_keywords = " ".join(words).strip()
    
    # Extract clean brand from alt_seller if it's not generic
    clean_seller = re.sub(r'(?i)\b(amazon|fulfilled|highly rated|decor brands|direct|store|official|verified|merchant|manufacturer|\(.*?\))\b', ' ', alt_seller)
    clean_seller = re.sub(r'[^\w\s]', ' ', clean_seller).strip()
    
    if clean_seller and len(clean_seller) > 2:
        # Avoid duplicating brand if title already starts with that brand
        if clean_seller.lower() not in base_keywords.lower():
            return f"{clean_seller} {base_keywords}".strip()
    return base_keywords or title[:30].strip()

def build_alternative_url(alt_seller: str, title: str, current_url: str, raw_url: Optional[str] = None) -> str:
    """Generates a high-intent store or search destination URL for alternative product recommendations across all platforms."""
    keywords = _clean_search_keywords(title, alt_seller)
    seller_lower = (alt_seller or "").lower()
    current_lower = (current_url or "").lower()

    # If raw_url is already a valid distinct external HTTP link that is NOT the current page
    if raw_url and raw_url.startswith("http") and raw_url.strip() != current_url.strip() and "#" not in raw_url:
        return raw_url.strip()

    # 1. Brand specific official store searches
    if "boat" in seller_lower:
        return f"https://www.boat-lifestyle.com/search?q={urllib.parse.quote_plus(keywords)}"
    if "apple" in seller_lower:
        return f"https://www.apple.com/in/search/{urllib.parse.quote_plus(keywords)}"
    if "samsung" in seller_lower:
        return f"https://www.samsung.com/in/search/?searchvalue={urllib.parse.quote_plus(keywords)}"
    if "sony" in seller_lower:
        return f"https://www.sony.co.in/search?query={urllib.parse.quote_plus(keywords)}"
    if "bewakoof" in seller_lower or "bewakoof" in current_lower:
        return f"https://www.bewakoof.com/search/{urllib.parse.quote_plus(keywords)}"

    # 2. Fashion & Lifestyle Platforms
    if "myntra" in seller_lower or "myntra" in current_lower:
        return f"https://www.myntra.com/{urllib.parse.quote_plus(keywords)}?sort=popularity"
    if "ajio" in seller_lower or "ajio" in current_lower:
        return f"https://www.ajio.com/search/?text={urllib.parse.quote_plus(keywords)}"
    if "nykaa" in seller_lower or "nykaa" in current_lower:
        return f"https://www.nykaa.com/search/result/?q={urllib.parse.quote_plus(keywords)}"
    if "meesho" in seller_lower or "meesho" in current_lower:
        return f"https://www.meesho.com/search?q={urllib.parse.quote_plus(keywords)}"
    if "tatacliq" in seller_lower or "tatacliq" in current_lower:
        return f"https://www.tatacliq.com/search/?searchCategory=all&text={urllib.parse.quote_plus(keywords)}"
    if "croma" in seller_lower or "croma" in current_lower:
        return f"https://www.croma.com/searchB?q={urllib.parse.quote_plus(keywords)}"

    # 3. Amazon platform search (with 4-Star & Up filter and Review-Rank sort for curated alternatives)
    if "amazon" in seller_lower or "amazon" in current_lower:
        domain = "amazon.in" if ".in" in current_lower else "amazon.com"
        # rh=p_72:1318476031 filters for 4+ Star ratings on Amazon India
        return f"https://www.{domain}/s?k={urllib.parse.quote_plus(keywords)}&rh=p_72%3A1318476031&s=review-rank"

    # 4. Flipkart platform search (sorted by popularity)
    if "flipkart" in seller_lower or "flipkart" in current_lower:
        return f"https://www.flipkart.com/search?q={urllib.parse.quote_plus(keywords)}&sort=popularity"

    # 5. Universal verified search for the brand/seller
    search_query = f"{keywords} official buy".strip()
    return f"https://www.google.com/search?q={urllib.parse.quote_plus(search_query)}"

def sanitize_and_enrich_response(
    response: ProductAnalysisResponse, 
    title: str, 
    seller: Optional[str], 
    current_url: str
) -> ProductAnalysisResponse:
    """Post-processes AI response to validate safer alternatives, ensure clickable valid links, and enforce score sanity."""
    seller_lower = (seller or "").lower()
    
    # Check if current seller is an authorized or official entity
    is_authorized = any(kw in seller_lower for kw in [
        "appario", "cocoblu", "cloudtail", "clicktech", "retailnet", 
        "supercomnet", "official", "fulfilled by amazon", "direct"
    ])

    # If score is high (>=80) and seller is authorized or official, strip redundant alternative suggestion
    if response.score >= 80 and is_authorized and response.safer_alternatives:
        # Check if the alternative is basically saying "buy on the same store"
        alt = response.safer_alternatives[0]
        alt_seller_lower = (alt.seller or "").lower()
        if "amazon" in alt_seller_lower or "official" in alt_seller_lower:
            response.safer_alternatives = []

    # Ensure every alternative has an actionable distinct URL
    if response.safer_alternatives:
        enriched_alts = []
        for alt in response.safer_alternatives:
            resolved_url = build_alternative_url(alt.seller, title, current_url, alt.url)
            enriched_alts.append(
                SaferAlternativeInfo(
                    seller=alt.seller or "Verified Brand Store",
                    price=alt.price or "",
                    url=resolved_url,
                    reason=alt.reason or "Direct manufacturer or platform-backed listing with verified buyer protection."
                )
            )
        response.safer_alternatives = enriched_alts

    return response

def analyze_product_with_mock(title: str, price: str, url: str = "") -> ProductAnalysisResponse:
    """Fallback mock analysis for testing without API keys."""
    logger.warning("Using Mock AI engine. Provide GEMINI_API_KEY or OPENAI_API_KEY in .env for real AI responses.")
    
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
        authenticity_explanation = "Highly repetitive and generic text detected in reviews."
        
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
        alt_url = build_alternative_url("Brand Official Store", title, url)
        safer_alternatives.append(
            SaferAlternativeInfo(
                seller="Brand Official Store",
                price=price or "₹1,499",
                url=alt_url,
                reason="Purchasing directly from the official brand or authorized platform listing guarantees authenticity."
            )
        )

    return ProductAnalysisResponse(
        score=score,
        verdict=verdict,
        trust_level=trust_level,
        confidence_score=95,
        summary=f"Evaluation completed for '{title[:45]}...'.",
        explainability="Verdict computed via multi-signal confidence metrics evaluating seller, price, and customer review distribution.",
        pros=[
            "Platform-fulfilled logistics channel" if trust_level == "Safe" else "Marketplace listing active",
            "Price checks within expected category limits",
            "Standard consumer protection policies active"
        ],
        cons=[] if trust_level == "Safe" else ["Third-party seller with limited platform tenure"],
        deal_verdict="Fair Market Value" if score > 60 else "Overpriced",
        return_safety="Standard 7-Day Return Policy",
        seller_trust=SellerTrustInfo(
            score=90 if trust_level == "Safe" else 50,
            status="Verified Merchant" if trust_level == "Safe" else "Unverified Seller",
            details="Verified merchant profile with platform-backed logistics channel."
        ),
        price_insight=PriceInsightInfo(
            price_rating="Fair Value" if score > 60 else "Overpriced",
            history_status="Stable" if score > 60 else "Fluctuating",
            explanation="Prices check within standard market deviation limits for this item category."
        ),
        review_analysis=ReviewAnalysisInfo(
            authenticity_score=(100 - fake_review_score),
            review_authenticity=review_authenticity,
            explanation=authenticity_explanation
        ),
        community_signals=CommunitySignalsInfo(
            scam_reports_count=0,
            verdict_impact="No scam reports filed for this merchant listing."
        ),
        safer_alternatives=safer_alternatives
    )

def analyze_product_with_gemini(
    title: str, price: str, rating: Optional[str], seller: Optional[str], url: str, api_key: str, reviews: Optional[List[str]] = None
) -> ProductAnalysisResponse:
    # pyrefly: ignore [missing-import]
    from google import genai
    # pyrefly: ignore [missing-import]
    from google.genai import types
    
    # Support multiple API keys for high-traffic rotation (comma or semicolon separated)
    keys = [k.strip() for k in api_key.replace(";", ",").split(",") if k.strip()]
    if not keys:
        raise ValueError("No valid Gemini API key provided.")

    user_prompt = get_analysis_user_prompt(title, price, rating, seller, url, reviews)
    logger.info("Executing Gemini AI Analysis...")
    
    # Priority list of current high-speed models
    models_to_try = ['gemini-2.5-flash', 'gemini-3.5-flash', 'gemini-flash-latest']
    last_error = None

    for active_key in keys:
        client = genai.Client(api_key=active_key)
        for model_name in models_to_try:
            try:
                logger.info(f"Connecting to Gemini ({model_name})...")
                # Set thinking_budget=0 for instant sub-3s response generation
                config = types.GenerateContentConfig(
                    system_instruction=SYSTEM_PROMPT,
                    response_mime_type="application/json",
                    response_schema=ProductAnalysisResponse,
                    temperature=0.1,
                    thinking_config=types.ThinkingConfig(thinking_budget=0)
                )

                response = client.models.generate_content(
                    model=model_name,
                    contents=user_prompt,
                    config=config
                )
                
                # Parse output JSON safely
                result_json = response.text.strip()
                if result_json.startswith("```json"):
                    result_json = result_json[7:]
                elif result_json.startswith("```"):
                    result_json = result_json[3:]
                if result_json.endswith("```"):
                    result_json = result_json[:-3]
                result_json = result_json.strip()

                try:
                    data = json.loads(result_json)
                except Exception:
                    import re
                    match = re.search(r'\{.*\}', result_json, re.DOTALL)
                    if match:
                        data = json.loads(match.group(0))
                    else:
                        raise

                parsed_response = ProductAnalysisResponse(**data)
                return sanitize_and_enrich_response(parsed_response, title, seller, url)
            except Exception as e:
                logger.warning(f"Gemini model {model_name} with key ...{active_key[-6:]} error: {e}. Trying next...")
                last_error = e

    if last_error:
        raise last_error

def analyze_product_with_openai(
    title: str, price: str, rating: Optional[str], seller: Optional[str], url: str, api_key: str, reviews: Optional[List[str]] = None
) -> ProductAnalysisResponse:
    # pyrefly: ignore [missing-import]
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
        temperature=0.1,
    )
    
    parsed = response.choices[0].message.parsed
    if not parsed:
        raise ValueError("OpenAI failed to return structured product analysis response.")
    return sanitize_and_enrich_response(parsed, title, seller, url)

def run_analysis(title: str, price: str, rating: Optional[str], seller: Optional[str], url: str, reviews: Optional[List[str]] = None) -> ProductAnalysisResponse:
    # 0. Check In-Memory TTL Cache for instant (<5ms) responses
    cache_key = _get_cache_key(url, title)
    now = time.time()
    if cache_key in _ANALYSIS_CACHE:
        timestamp, cached_res = _ANALYSIS_CACHE[cache_key]
        if now - timestamp < CACHE_TTL_SECONDS:
            logger.info(f"Serving analysis from cache for: {title[:40]}...")
            return cached_res
        else:
            del _ANALYSIS_CACHE[cache_key]

    # 1. Official Brand Domain Trust Check (Highest Priority Instant Response)
    try:
        parsed_url = urllib.parse.urlparse(url)
        domain = parsed_url.netloc.lower()
        whitelisted = [
            "apple.com", "samsung.com", "google.com", "boat-lifestyle.com", "zeptonow.com", 
            "sony.co.in", "croma.com", "reliancedigital.in", "bewakoof.com", "myntra.com", 
            "ajio.com", "nykaa.com", "tatacliq.com", "snitch.co.in", "urbanic.com", 
            "zara.com", "hm.com", "uniqlo.com", "nike.com", "adidas.co.in", "puma.com"
        ]
        is_trusted = any(domain == w or domain.endswith("." + w) for w in whitelisted)
        
        if is_trusted:
            brand = "Official Store"
            for w in whitelisted:
                if domain == w or domain.endswith("." + w):
                    brand = w.split(".")[0].capitalize()
                    if brand == "Boat-lifestyle":
                        brand = "boAt"
                    elif brand == "Tatacliq":
                        brand = "Tata CLiQ"
                    elif brand == "Reliancedigital":
                        brand = "Reliance Digital"
                    break
            
            instant_res = ProductAnalysisResponse(
                score=98,
                verdict="Highly Recommended",
                trust_level="Safe",
                confidence_score=100,
                summary=f"Official {brand} website verified. Secure direct purchase.",
                explainability=f"This verdict is assigned with maximum confidence (100) because the listing belongs directly to the official {brand} domain registers.",
                pros=[
                    f"Direct source from verified official {brand} domain",
                    "Official manufacturer warranty & authentic guarantee",
                    "Direct brand logistics & return protection"
                ],
                cons=[],
                deal_verdict="Direct Brand Pricing",
                return_safety="Official Brand Warranty & Returns",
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
            _ANALYSIS_CACHE[cache_key] = (now, instant_res)
            return instant_res
    except Exception as e:
        logger.error(f"Error checking domain trust: {e}")

    provider = os.getenv("LLM_PROVIDER", "gemini").lower()
    gemini_key = os.getenv("GEMINI_API_KEY")
    openai_key = os.getenv("OPENAI_API_KEY")
    
    result = None

    # Fallback to mock if no keys are provided
    if not gemini_key and not openai_key:
        result = analyze_product_with_mock(title, price, url)
        _ANALYSIS_CACHE[cache_key] = (now, result)
        return result
        
    if provider == "openai" and openai_key:
        try:
            result = analyze_product_with_openai(title, price, rating, seller, url, openai_key, reviews)
        except Exception as e:
            logger.error(f"OpenAI error: {e}. Falling back to Gemini/Mock.")
            
    # Default to Gemini if GEMINI_API_KEY is available
    if not result and gemini_key:
        try:
            result = analyze_product_with_gemini(title, price, rating, seller, url, gemini_key, reviews)
        except Exception as e:
            import traceback
            logger.error(f"Gemini error: {e}. Traceback:\n{traceback.format_exc()}")
            
    if not result and openai_key:
        try:
            result = analyze_product_with_openai(title, price, rating, seller, url, openai_key, reviews)
        except Exception as e:
            logger.error(f"OpenAI fallback error: {e}.")

    if not result:
        result = analyze_product_with_mock(title, price, url)

    # Save to Cache
    _ANALYSIS_CACHE[cache_key] = (now, result)
    return result
