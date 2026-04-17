"""
Smart Attendance AI Service
FastAPI — Face Recognition + RAG Teaching Assistant
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from pathlib import Path
import os
from loguru import logger
from dotenv import load_dotenv

load_dotenv()

from routers.face_router import router as face_router
from routers.rag_router  import router as rag_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Starting Smart Attendance AI Service...")
    for d in [
        os.getenv("EMBEDDINGS_DIR",   "./data/embeddings"),
        os.getenv("VECTOR_STORE_DIR", "./data/vector_store"),
        os.getenv("DOCUMENTS_DIR",    "./data/documents"),
        "./data/uploads",
        "./logs",
    ]:
        Path(d).mkdir(parents=True, exist_ok=True)
    logger.info("All data directories ready")
    yield
    logger.info("AI Service shutting down")


app = FastAPI(
    title="Smart Attendance AI Service",
    description="Face recognition + RAG teaching assistant",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(face_router, prefix="/face", tags=["Face Recognition"])
app.include_router(rag_router,  prefix="/rag",  tags=["RAG Assistant"])


@app.get("/health")
async def health():
    return {
        "status": "OK",
        "service": "Smart Attendance AI Service",
        "face_backend": "mediapipe + opencv",
        "rag_backend":  "anthropic embeddings + numpy",
    }


@app.get("/")
async def root():
    return {"message": "Smart Attendance AI Service v2", "docs": "/docs"}
