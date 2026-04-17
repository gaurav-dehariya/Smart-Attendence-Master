"""
RAG Teaching Assistant Router
Endpoints for document upload, listing, deletion, and chat.
"""

import shutil
import uuid
from pathlib import Path

from fastapi import APIRouter, File, UploadFile, Form, HTTPException
from pydantic import BaseModel
from typing import Optional
from loguru import logger

from services.rag_service import (
    ingest_document,
    retrieve_context,
    generate_answer,
    list_documents,
    delete_document,
)

router        = APIRouter()
DOCUMENTS_DIR = Path("./data/documents")


# ── Schemas ───────────────────────────────────────────────────────────────────
class ChatRequest(BaseModel):
    question:   str
    subject:    Optional[str] = None
    session_id: Optional[str] = None


# ── POST /rag/upload ──────────────────────────────────────────────────────────
@router.post("/upload")
async def upload_document(
    file:    UploadFile = File(...),
    subject: str        = Form("General"),
    title:   str        = Form(""),
):
    """
    Upload a PDF / DOCX / TXT / MD file, extract its text,
    chunk it, embed it, and store in the numpy vector store.
    """
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file provided")

    doc_title = title.strip() or Path(file.filename).stem.replace("_", " ").title()

    # Save file with safe unique name
    DOCUMENTS_DIR.mkdir(parents=True, exist_ok=True)
    ext       = Path(file.filename).suffix or ".pdf"
    safe_name = f"{uuid.uuid4().hex}{ext}"
    file_path = DOCUMENTS_DIR / safe_name

    with open(file_path, "wb") as f:
        shutil.copyfileobj(file.file, f)

    try:
        result = ingest_document(
            file_path=str(file_path),
            filename=file.filename,
            title=doc_title,
            subject=subject,
        )
        return {"message": "Document uploaded and indexed successfully", **result}
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))
    except Exception as e:
        logger.error(f"Ingest error: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to process document: {e}")


# ── POST /rag/chat ────────────────────────────────────────────────────────────
@router.post("/chat")
async def chat(req: ChatRequest):
    """
    RAG pipeline:
      1. Embed the question
      2. Retrieve top-K relevant chunks via cosine similarity
      3. Send question + context to Claude → return answer + sources
    """
    if not req.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty")

    logger.info(f"RAG question: {req.question[:80]}...")

    context_items = retrieve_context(
        question=req.question,
        subject=req.subject if req.subject and req.subject not in ("All", "") else None,
    )
    logger.info(f"  Retrieved {len(context_items)} chunk(s)")

    answer = generate_answer(req.question, context_items)

    # Deduplicate sources
    sources, seen = [], set()
    for item in context_items:
        key = item["title"]
        if key not in seen:
            sources.append({
                "title":    item["title"],
                "filename": item["filename"],
                "subject":  item["subject"],
                "score":    item["score"],
            })
            seen.add(key)

    return {
        "answer":       answer,
        "sources":      sources,
        "session_id":   req.session_id,
        "context_used": len(context_items),
    }


# ── GET /rag/documents ────────────────────────────────────────────────────────
@router.get("/documents")
async def get_documents():
    docs = list_documents()
    return {"documents": docs, "total": len(docs)}


# ── DELETE /rag/documents/{doc_id} ───────────────────────────────────────────
@router.delete("/documents/{doc_id}")
async def remove_document(doc_id: str):
    success = delete_document(doc_id)
    if not success:
        raise HTTPException(status_code=404, detail="Document not found")
    return {"message": "Document removed from knowledge base", "doc_id": doc_id}
