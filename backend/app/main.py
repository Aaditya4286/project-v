import os
# pyrefly: ignore [missing-import]
import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
# pyrefly: ignore [missing-import]
from dotenv import load_dotenv

load_dotenv()

app = FastAPI(
    title="Vishwa AI Backend",
    description="Backend service for Vishwa AI (Project V) Chrome Extension",
    version="1.0.0"
)

# Configure CORS to allow chrome extension requests
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In development, allow all origins including Chrome extensions
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

from app.routes import router as analysis_router
app.include_router(analysis_router, prefix="/api")

@app.get("/")
async def root():
    return {
        "status": "online",
        "app": "Vishwa AI Backend",
        "version": "1.0.0",
        "provider_configured": os.getenv("LLM_PROVIDER", "gemini")
    }

if __name__ == "__main__":
    port = int(os.getenv("PORT", 8000))
    # Run uvicorn server
    uvicorn.run("app.main:app", host="0.0.0.0", port=port, reload=True)
