from pydantic import BaseModel, Field
from typing import List, Optional

class ProductAnalysisRequest(BaseModel):
    url: str = Field(..., description="The URL of the e-commerce product page")
    title: str = Field(..., description="The product title")
    price: str = Field(..., description="The product price as displayed")
    rating: Optional[str] = Field(None, description="The product rating and reviews count (if available)")
    seller: Optional[str] = Field(None, description="The seller name (if available)")

class ProductAnalysisResponse(BaseModel):
    score: int = Field(..., description="Trust or value score from 0 to 100")
    verdict: str = Field(..., description="Short verdict, e.g., 'Highly Recommended', 'Proceed with Caution', or 'Avoid'")
    summary: str = Field(..., description="A 1-2 sentence overview of why this score was given")
    pros: List[str] = Field(..., description="List of 2-3 key positive aspects about the product or seller")
    cons: List[str] = Field(..., description="List of 2-3 key negative or risky aspects found")
    warning_flags: List[str] = Field(..., description="Critical warning flags (e.g., fake reviews check, overpriced, unknown seller). Empty if none.")
