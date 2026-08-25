from pydantic import BaseModel, Field
from typing import List, Optional

class ProductAnalysisRequest(BaseModel):
    url: str = Field(..., description="The URL of the e-commerce product page")
    title: str = Field(..., description="The product title")
    price: str = Field(..., description="The product price as displayed")
    rating: Optional[str] = Field(None, description="The product rating and reviews count (if available)")
    seller: Optional[str] = Field(None, description="The seller name (if available)")
    reviews: Optional[List[str]] = Field(None, description="Recent review texts scraped from the page (if available)")


class SellerTrustInfo(BaseModel):
    score: int = Field(..., description="Seller trust score from 0 to 100")
    status: str = Field(..., description="Seller status label, e.g. 'Verified Merchant', 'Unknown Seller', 'Suspicious Seller'")
    details: str = Field(..., description="Summary details about account age, feedback, or flags")

class PriceInsightInfo(BaseModel):
    price_rating: str = Field(..., description="E.g., 'Bargain', 'Fair Value', 'Overpriced', 'Suspiciously Cheap'")
    history_status: str = Field(..., description="Pricing trend, e.g., 'Stable', 'Fluctuating', 'Inflated Before Sale'")
    explanation: str = Field(..., description="Why the price was rated this way")

class ReviewAnalysisInfo(BaseModel):
    authenticity_score: int = Field(..., description="Review authenticity score from 0 to 100")
    review_authenticity: str = Field(..., description="Legitimacy label: 'High', 'Medium', or 'Low'")
    explanation: str = Field(..., description="Why the reviews are rated this way (e.g. boilerplate, repeated phrases)")

class CommunitySignalsInfo(BaseModel):
    scam_reports_count: int = Field(..., description="Number of user-reported scam flags")
    verdict_impact: str = Field(..., description="Description of community sentiment impact")

class SaferAlternativeInfo(BaseModel):
    seller: str = Field(..., description="Suggested seller/listing name")
    price: str = Field(..., description="Price of the alternative")
    url: str = Field(..., description="Link to the alternative listing")
    reason: str = Field(..., description="Why this alternative is safer/better")

class ProductAnalysisResponse(BaseModel):
    score: int = Field(..., description="Overall Trust Score from 0 to 100")
    verdict: str = Field(..., description="Short verdict, e.g., 'Highly Recommended', 'Recommended', 'Proceed with Caution', or 'Avoid'")
    trust_level: str = Field(..., description="Unified category: 'Safe', 'Caution', or 'Risky'")
    confidence_score: int = Field(..., description="Engine confidence level from 0 to 100")
    summary: str = Field(..., description="A 1-2 sentence overview of why this score was given")
    explainability: str = Field(..., description="A detailed explanation of why this score and verdict was given")
    
    # Nested Info Blocks
    seller_trust: SellerTrustInfo = Field(..., description="Seller credibility details")
    price_insight: PriceInsightInfo = Field(..., description="Price history intelligence details")
    review_analysis: ReviewAnalysisInfo = Field(..., description="Review authenticity intelligence details")
    community_signals: CommunitySignalsInfo = Field(..., description="User community signals details")
    safer_alternatives: List[SaferAlternativeInfo] = Field(..., description="Suggested safer alternatives")
