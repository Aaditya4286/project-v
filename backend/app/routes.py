import asyncio
import traceback
from fastapi import APIRouter, HTTPException
from app.models import ProductAnalysisRequest, ProductAnalysisResponse
from app.ai import run_analysis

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
            reviews=request.reviews
        )
        return response
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))

