import asyncio
import traceback
import urllib.request
import urllib.parse
import re
from fastapi import APIRouter, HTTPException
from app.models import (
    ProductAnalysisRequest, 
    ProductAnalysisResponse, 
    EventTrackRequest, 
    ListingReportRequest, 
    WebScanRequest, 
    GenericMessageResponse
)
from app.ai import (
    run_analysis, 
    record_event, 
    record_listing_report, 
    get_analytics_summary
)

router = APIRouter()

@router.post("/analyze-product", response_model=ProductAnalysisResponse)
async def analyze_product(request: ProductAnalysisRequest):
    try:
        # Offload synchronous AI network calls to threadpool
        response = await asyncio.to_thread(
            run_analysis,
            title=request.title,
            price=request.price,
            rating=request.rating,
            seller=request.seller,
            url=request.url,
            reviews=request.reviews,
            mrp=request.mrp,
            discount_percent=request.discount_percent,
            return_policy=request.return_policy
        )
        return response
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/track-event", response_model=GenericMessageResponse)
async def track_event(event: EventTrackRequest):
    try:
        record_event(event.model_dump())
        return GenericMessageResponse(success=True, message=f"Event '{event.event_type}' logged successfully.")
    except Exception as e:
        return GenericMessageResponse(success=False, message=str(e))

@router.post("/report-listing", response_model=GenericMessageResponse)
async def report_listing(report: ListingReportRequest):
    try:
        total_flags = record_listing_report(report.model_dump())
        # Also log as telemetry event
        record_event({
            "event_type": "listing_reported",
            "url": report.url,
            "seller": report.seller,
            "reason": report.reason,
            "install_id": report.install_id
        })
        return GenericMessageResponse(
            success=True, 
            message="Listing report submitted. Community flag count updated.",
            data={"total_flags": total_flags}
        )
    except Exception as e:
        return GenericMessageResponse(success=False, message=str(e))

def _fetch_quick_page_meta(url: str):
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    }
    try:
        req = urllib.request.Request(url, headers=headers)
        with urllib.request.urlopen(req, timeout=4.5) as response:
            html = response.read().decode('utf-8', errors='ignore')
            
            og_match = re.search(r'<meta[^>]*property=["\']og:title["\'][^>]*content=["\'](.*?)["\']', html, re.IGNORECASE)
            title_match = re.search(r'<title>(.*?)</title>', html, re.IGNORECASE)
            title = (og_match.group(1) if og_match else (title_match.group(1) if title_match else "")).strip()
            
            price_match = re.search(r'(?:₹|Rs\.?|INR)\s*([0-9,]+(?:\.[0-9]{2})?)', html)
            price = f"₹{price_match.group(1)}" if price_match else "Market Price"
            
            seller = "Online Marketplace Merchant"
            if "amazon" in url.lower():
                seller = "Amazon Listing"
            elif "flipkart" in url.lower():
                seller = "Flipkart Listing"
            elif "myntra" in url.lower():
                seller = "Myntra Store"
                
            return title or "E-Commerce Product", price, seller
    except Exception:
        parsed = urllib.parse.urlparse(url)
        path_name = parsed.path.replace("-", " ").replace("/", " ").strip()
        title = path_name[:65].capitalize() or f"{parsed.netloc} Product"
        return title, "Market Price", f"{parsed.netloc} Store"

@router.post("/web-scan", response_model=ProductAnalysisResponse)
async def web_scan(request: WebScanRequest):
    """Enables web visitors & mobile phone shoppers to audit any product URL directly."""
    try:
        url = request.url.strip()
        if not url.startswith("http"):
            url = "https://" + url
            
        title, price, seller = await asyncio.to_thread(_fetch_quick_page_meta, url)
        
        response = await asyncio.to_thread(
            run_analysis,
            title=title,
            price=price,
            rating="4.0 out of 5 stars",
            seller=seller,
            url=url
        )
        return response
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/analytics")
async def get_analytics():
    return get_analytics_summary()

