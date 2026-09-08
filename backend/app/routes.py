import asyncio
import traceback
import urllib.request
import urllib.parse
import re
from typing import Optional
from fastapi import APIRouter, HTTPException
from app.models import (
    ProductAnalysisRequest, 
    ProductAnalysisResponse, 
    EventTrackRequest, 
    ListingReportRequest, 
    WebScanRequest, 
    GenericMessageResponse,
    PriceAlertRequest,
    PriceHistorySummary
)
from app.ai import (
    run_analysis, 
    record_event, 
    record_listing_report, 
    get_analytics_summary
)
from app.db import (
    record_price_point,
    get_price_history_summary,
    save_price_alert,
    save_scam_report,
    get_scam_flags_count,
    save_telemetry_event,
    get_db_analytics_summary
)

router = APIRouter()

@router.post("/analyze-product", response_model=ProductAnalysisResponse)
async def analyze_product(request: ProductAnalysisRequest):
    try:
        # 1. Offload synchronous AI network calls to threadpool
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

        # 2. Record price snapshot in persistent database
        store = "Amazon" if "amazon" in request.url.lower() else ("Flipkart" if "flipkart" in request.url.lower() else "Marketplace")
        await asyncio.to_thread(
            record_price_point,
            url=request.url,
            title=request.title,
            price_display=request.price,
            mrp_display=request.mrp,
            store=store
        )

        # 3. Attach recorded historical price stats to response
        price_stats = await asyncio.to_thread(get_price_history_summary, request.url, request.price)
        response.price_history = PriceHistorySummary(**price_stats)

        # 4. Attach persistent scam flags count
        db_flags = await asyncio.to_thread(get_scam_flags_count, request.url)
        if db_flags > 0:
            response.community_signals.scam_reports_count = max(response.community_signals.scam_reports_count, db_flags)
            response.community_signals.verdict_impact = f"{response.community_signals.scam_reports_count} verified scam reports on file for this listing."

        # 5. Log scan telemetry event to DB
        save_telemetry_event({
            "event_type": "scan",
            "domain": store,
            "score": response.score
        })

        return response
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/price-alert", response_model=GenericMessageResponse)
async def create_price_alert(request: PriceAlertRequest):
    """Subscribes a shopper's email to price drop alerts for a product."""
    try:
        res = await asyncio.to_thread(
            save_price_alert,
            email=request.email,
            url=request.url,
            title=request.title or "Tracked Product",
            target_price=request.target_price,
            current_price_display=request.current_price or ""
        )
        return GenericMessageResponse(
            success=True,
            message=res["message"],
            data={"alert_id": res.get("alert_id")}
        )
    except Exception as e:
        return GenericMessageResponse(success=False, message=str(e))

@router.get("/price-history")
async def get_price_history(url: str, current_price: Optional[str] = None):
    """Fetches price trajectory and stats for a given product URL."""
    try:
        return await asyncio.to_thread(get_price_history_summary, url, current_price)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/track-event", response_model=GenericMessageResponse)
async def track_event(event: EventTrackRequest):
    try:
        event_dict = event.model_dump()
        record_event(event_dict)
        save_telemetry_event(event_dict)
        return GenericMessageResponse(success=True, message=f"Event '{event.event_type}' logged successfully.")
    except Exception as e:
        return GenericMessageResponse(success=False, message=str(e))

@router.post("/report-listing", response_model=GenericMessageResponse)
async def report_listing(report: ListingReportRequest):
    try:
        report_dict = report.model_dump()
        record_listing_report(report_dict)
        db_flags = save_scam_report(report_dict)
        
        # Log telemetry
        save_telemetry_event({
            "event_type": "listing_reported",
            "domain": report.url,
            "install_id": report.install_id
        })
        
        return GenericMessageResponse(
            success=True, 
            message="Listing report submitted. Community flag count updated.",
            data={"total_flags": db_flags}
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

        # Log scan telemetry to DB and memory
        store = "Amazon" if "amazon" in url.lower() else ("Flipkart" if "flipkart" in url.lower() else "Web Scanner")
        save_telemetry_event({
            "event_type": "scan",
            "domain": store,
            "score": response.score
        })
        record_event({
            "event_type": "scan",
            "domain": store,
            "score": response.score
        })

        return response
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/analytics")
async def get_analytics():
    return get_db_analytics_summary()
