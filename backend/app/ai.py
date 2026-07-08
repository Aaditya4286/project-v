import os
import json
import logging
from typing import Optional
from dotenv import load_dotenv
from app.models import ProductAnalysisResponse
from app.prompts import SYSTEM_PROMPT, get_analysis_user_prompt

load_dotenv()
logger = logging.getLogger("vishwa-ai")

def analyze_product_with_mock(title: str, price: str) -> ProductAnalysisResponse:
    """Fallback mock analysis for testing without API keys."""
    logger.warning("Using Mock AI engine. Provide GEMINI_API_KEY or OPENAI_API_KEY in .env for real AI responses.")
    
    # Simple rule-based mock logic to make the mock interactive and dynamic
    title_lower = title.lower()
    score = 85
    verdict = "Highly Recommended"
    warning_flags = []
    
    if "refurbished" in title_lower or "renewed" in title_lower:
        score = 65
        verdict = "Proceed with Caution"
        warning_flags.append("Renewed/Refurbished item - verify warranty details.")
    elif "generic" in title_lower or "unbranded" in title_lower:
        score = 45
        verdict = "Avoid"
        warning_flags.append("Generic or unbranded item with high risk of low quality.")
        
    try:
        clean_price = float(''.join(c for c in price if c.isdigit() or c == '.'))
        if clean_price > 100000:
            warning_flags.append("High value transaction - ensure seller has return policy.")
    except Exception:
        pass
        
    return ProductAnalysisResponse(
        score=score,
        verdict=verdict,
        summary=f"Mock Analysis for '{title[:40]}...'. To activate real AI analysis, add your API key in backend/.env.",
        pros=["Affordable pricing option" if score > 50 else "Cheap entry level", "Popular product category"],
        cons=["Lacks real LLM validation" if len(warning_flags) == 0 else warning_flags[0]],
        warning_flags=warning_flags
    )

def analyze_product_with_gemini(
    title: str, price: str, rating: Optional[str], seller: Optional[str], url: str, api_key: str
) -> ProductAnalysisResponse:
    from google import genai
    from google.genai import types
    
    client = genai.Client(api_key=api_key)
    user_prompt = get_analysis_user_prompt(title, price, rating, seller, url)
    
    response = client.models.generate_content(
        model='gemini-2.5-flash',
        contents=user_prompt,
        config=types.GenerateContentConfig(
            system_instruction=SYSTEM_PROMPT,
            response_mime_type="application/json",
            response_schema=ProductAnalysisResponse,
            temperature=0.2,
        )
    )
    
    # Parse output JSON
    result_json = response.text.strip()
    data = json.loads(result_json)
    return ProductAnalysisResponse(**data)

def analyze_product_with_openai(
    title: str, price: str, rating: Optional[str], seller: Optional[str], url: str, api_key: str
) -> ProductAnalysisResponse:
    from openai import OpenAI
    
    client = OpenAI(api_key=api_key)
    user_prompt = get_analysis_user_prompt(title, price, rating, seller, url)
    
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

def run_analysis(title: str, price: str, rating: Optional[str], seller: Optional[str], url: str) -> ProductAnalysisResponse:
    provider = os.getenv("LLM_PROVIDER", "gemini").lower()
    gemini_key = os.getenv("GEMINI_API_KEY")
    openai_key = os.getenv("OPENAI_API_KEY")
    
    # Fallback to whichever key is provided
    if not gemini_key and not openai_key:
        return analyze_product_with_mock(title, price)
        
    if provider == "openai" and openai_key:
        try:
            return analyze_product_with_openai(title, price, rating, seller, url, openai_key)
        except Exception as e:
            logger.error(f"OpenAI error: {e}. Falling back to mock.")
            return analyze_product_with_mock(title, price)
            
    # Default to Gemini if GEMINI_API_KEY is available
    if gemini_key:
        try:
            return analyze_product_with_gemini(title, price, rating, seller, url, gemini_key)
        except Exception as e:
            logger.error(f"Gemini error: {e}. Falling back to mock.")
            return analyze_product_with_mock(title, price)
            
    # In case provider is set to openai but key isn't there, try gemini
    if openai_key:
        try:
            return analyze_product_with_openai(title, price, rating, seller, url, openai_key)
        except Exception as e:
            logger.error(f"OpenAI fallback error: {e}. Falling back to mock.")
            return analyze_product_with_mock(title, price)
            
    return analyze_product_with_mock(title, price)
