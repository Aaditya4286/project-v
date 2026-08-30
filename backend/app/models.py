# pyrefly: ignore [missing-import]
from pydantic import BaseModel, Field
from typing import List, Optional

class ProductAnalysisRequest(BaseModel):
    url: str = Field(..., description="The URL of the e-commerce product page")
    title: str = Field(..., description="The product title")
    price: str = Field(..., description="The product price as displayed")
    mrp: Optional[str] = Field(None, description="Original list price or MRP before discount")
    discount_percent: Optional[str] = Field(None, description="Claimed discount percentage (e.g. '80% off')")
    return_policy: Optional[str] = Field(None, description="Scraped return or replacement policy")
    rating: Optional[str] = Field(None, description="The product rating and reviews count (if available)")
    seller: Optional[str] = Field(None, description="The seller name (if available)")
    reviews: Optional[List[str]] = Field(None, description="Recent review texts scraped from the page (if available)")

class EventTrackRequest(BaseModel):
    event_type: str = Field(..., description="Type of event: 'install', 'uninstall', 'scan', 'share', 'badge_click'")
    install_id: Optional[str] = Field(None, description="Anonymous installation UUID")
    platform: Optional[str] = Field(None, description="Browser or OS platform (e.g. Chrome, Edge, Brave, Kiwi)")
    domain: Optional[str] = Field(None, description="Domain visited (e.g. amazon.in, flipkart.com)")
    score: Optional[int] = Field(None, description="Trust score if event is scan")
    timestamp: Optional[float] = Field(None, description="Client Unix timestamp in seconds")

class ListingReportRequest(BaseModel):
    url: str = Field(..., description="Product page URL reported")
    title: str = Field(..., description="Product title")
    seller: Optional[str] = Field(None, description="Seller or brand name")
    reason: str = Field(..., description="Reason for report: 'Counterfeit / Replica', 'Fake Reviews', 'Refused Return', 'Wrong / Empty Box', 'Misleading Price'")
    comments: Optional[str] = Field(None, description="Optional user comments or details")
    install_id: Optional[str] = Field(None, description="Anonymous installation ID")

class WebScanRequest(BaseModel):
    url: str = Field(..., description="Amazon, Flipkart, or e-commerce URL to audit via web")

class PriceAlertRequest(BaseModel):
    email: str = Field(..., description="User email for price drop notifications")
    url: str = Field(..., description="Product page URL to track")
    title: Optional[str] = Field("", description="Product title")
    target_price: Optional[float] = Field(None, description="Price threshold to trigger alert")
    current_price: Optional[str] = Field("", description="Current price string when alert was set")

class PriceHistorySummary(BaseModel):
    lowest_price: str = Field("N/A", description="Lowest price recorded in database")
    highest_price: str = Field("N/A", description="Highest price recorded in database")
    average_price: str = Field("N/A", description="Average price recorded in database")
    data_points_count: int = Field(0, description="Total price snapshots recorded")
    trend: str = Field("Stable", description="Pricing trend: 'Price Dropped Recently', 'Price Inflated Recently', 'Stable'")
    is_all_time_low: bool = Field(False, description="True if current price is at or below historical lowest")

class GenericMessageResponse(BaseModel):
    success: bool = True
    message: str
    data: Optional[dict] = None


class SellerTrustInfo(BaseModel):
    score: int = Field(default=80, description="Seller trust score from 0 to 100")
    status: str = Field(default="Verified Merchant", description="Seller status label, e.g. 'Verified Merchant', 'Unknown Seller', 'Suspicious Seller'")
    details: str = Field(default="Seller profile verified.", description="Summary details about account age, feedback, or flags")

class PriceInsightInfo(BaseModel):
    price_rating: str = Field(default="Fair Value", description="E.g., 'Bargain', 'Fair Value', 'Overpriced', 'Suspiciously Cheap'")
    history_status: str = Field(default="Stable", description="Pricing trend, e.g., 'Stable', 'Fluctuating', 'Inflated Before Sale'")
    explanation: str = Field(default="Pricing matches market expectations.", description="Why the price was rated this way")

class ReviewAnalysisInfo(BaseModel):
    authenticity_score: int = Field(default=85, description="Review authenticity score from 0 to 100")
    review_authenticity: str = Field(default="High", description="Legitimacy label: 'High', 'Medium', or 'Low'")
    explanation: str = Field(default="Reviews show consistent customer satisfaction.", description="Why the reviews are rated this way")

class CommunitySignalsInfo(BaseModel):
    scam_reports_count: int = Field(default=0, description="Number of user-reported scam flags")
    verdict_impact: str = Field(default="No community scam flags found.", description="Description of community sentiment impact")

class SaferAlternativeInfo(BaseModel):
    seller: str = Field(default="Brand Official Store", description="Suggested seller/listing name")
    price: str = Field(default="", description="Price of the alternative")
    url: str = Field(default="#", description="Link to the alternative listing")
    reason: str = Field(default="Direct official source.", description="Why this alternative is safer/better")

class ProductAnalysisResponse(BaseModel):
    title: Optional[str] = Field(default="", description="The product title evaluated")
    score: int = Field(default=85, description="Overall Trust Score from 0 to 100")
    verdict: str = Field(default="Recommended", description="Short verdict, e.g., 'Highly Recommended', 'Recommended', 'Proceed with Caution', or 'Avoid'")
    trust_level: str = Field(default="Safe", description="Unified category: 'Safe', 'Caution', or 'Risky'")
    confidence_score: int = Field(default=90, description="Engine confidence level from 0 to 100")
    summary: str = Field(default="Product evaluated successfully.", description="A 1-2 sentence overview of why this score was given")
    explainability: str = Field(default="Multi-factor evaluation completed.", description="A detailed explanation of why this score and verdict was given")
    
    # Trust & Decision Highlights
    pros: List[str] = Field(default_factory=lambda: ["Reputable seller profile", "Fair market price"], description="Key positive signals detected")
    cons: List[str] = Field(default_factory=list, description="Watchout signals or minor drawbacks detected")
    deal_verdict: str = Field(default="Fair Market Value", description="E.g. 'Great Deal', 'Fair Market Value', 'Inflated MRP Discount', 'Overpriced'")
    return_safety: str = Field(default="Standard Return Policy", description="E.g. '7-Day Replacement Policy', 'Brand Warranty Covered', 'Non-Returnable Alert'")

    # Nested Info Blocks
    seller_trust: SellerTrustInfo = Field(default_factory=SellerTrustInfo, description="Seller credibility details")
    price_insight: PriceInsightInfo = Field(default_factory=PriceInsightInfo, description="Price history intelligence details")
    review_analysis: ReviewAnalysisInfo = Field(default_factory=ReviewAnalysisInfo, description="Review authenticity intelligence details")
    community_signals: CommunitySignalsInfo = Field(default_factory=CommunitySignalsInfo, description="User community signals details")
    safer_alternatives: List[SaferAlternativeInfo] = Field(default_factory=list, description="Suggested safer alternatives")
    price_history: Optional[PriceHistorySummary] = Field(default=None, description="Recorded historical price metrics")
