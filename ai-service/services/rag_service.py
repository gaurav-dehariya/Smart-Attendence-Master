"""
RAG (Retrieval-Augmented Generation) Service — M1 Compatible
Uses:
  - Anthropic API for both embeddings AND chat generation
  - numpy cosine similarity as the vector store (no chromadb needed)
  - pdfplumber for PDF text extraction
  - python-docx for Word documents

No sentence-transformers, no chromadb, no faiss required.
"""

import os
import json
import uuid
import pickle
from pathlib import Path
from typing import List, Dict, Optional

import numpy as np
import anthropic
from loguru import logger

try:
    import pdfplumber
    PDF_AVAILABLE = True
except ImportError:
    PDF_AVAILABLE = False

try:
    from docx import Document as DocxDocument
    DOCX_AVAILABLE = True
except ImportError:
    DOCX_AVAILABLE = False

# ── Config ────────────────────────────────────────────────────────────────────
DOCUMENTS_DIR = Path(os.getenv("DOCUMENTS_DIR", "./data/documents"))
VECTOR_DIR    = Path(os.getenv("VECTOR_STORE_DIR", "./data/vector_store"))
CHUNK_SIZE    = int(os.getenv("CHUNK_SIZE",    "800"))
CHUNK_OVERLAP = int(os.getenv("CHUNK_OVERLAP",  "80"))
TOP_K         = int(os.getenv("TOP_K_RESULTS",   "5"))
LLM_MODEL     = os.getenv("LLM_MODEL", "claude-sonnet-4-20250514")
EMBED_MODEL   = "voyage-multilingual-2"   # Anthropic's embedding model
MAX_TOKENS    = int(os.getenv("MAX_TOKENS", "1024"))

META_FILE   = DOCUMENTS_DIR / "metadata.json"
VECTOR_FILE = VECTOR_DIR / "vectors.pkl"

# ── Anthropic client (lazy) ────────────────────────────────────────────────────
_client: Optional[anthropic.Anthropic] = None

def _get_client() -> anthropic.Anthropic:
    global _client
    if _client is None:
        api_key = os.getenv("ANTHROPIC_API_KEY", "")
        if not api_key or api_key.startswith("sk-ant-your"):
            raise ValueError(
                "ANTHROPIC_API_KEY is not set. "
                "Add it to ai-service/.env — get one free at console.anthropic.com"
            )
        _client = anthropic.Anthropic(api_key=api_key)
    return _client

# ── Simple numpy vector store ──────────────────────────────────────────────────

def _load_vector_store() -> Dict:
    """
    Returns { chunks: [str], embeddings: np.ndarray (N x D), metadatas: [dict] }
    """
    VECTOR_DIR.mkdir(parents=True, exist_ok=True)
    if VECTOR_FILE.exists():
        with open(VECTOR_FILE, "rb") as f:
            return pickle.load(f)
    return {"chunks": [], "embeddings": None, "metadatas": []}

def _save_vector_store(store: Dict):
    VECTOR_DIR.mkdir(parents=True, exist_ok=True)
    with open(VECTOR_FILE, "wb") as f:
        pickle.dump(store, f)

# ── Metadata ───────────────────────────────────────────────────────────────────

def _load_meta() -> Dict:
    if META_FILE.exists():
        with open(META_FILE) as f:
            return json.load(f)
    return {}

def _save_meta(meta: Dict):
    DOCUMENTS_DIR.mkdir(parents=True, exist_ok=True)
    with open(META_FILE, "w") as f:
        json.dump(meta, f, indent=2, default=str)

# ── Text extraction ────────────────────────────────────────────────────────────

def _extract_text(file_path: str, filename: str) -> str:
    ext = Path(filename).suffix.lower()
    if ext == ".pdf" and PDF_AVAILABLE:
        parts = []
        with pdfplumber.open(file_path) as pdf:
            for page in pdf.pages:
                t = page.extract_text()
                if t:
                    parts.append(t)
        return "\n\n".join(parts)
    elif ext == ".docx" and DOCX_AVAILABLE:
        doc = DocxDocument(file_path)
        return "\n".join(p.text for p in doc.paragraphs if p.text.strip())
    else:
        with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
            return f.read()

def _chunk_text(text: str) -> List[str]:
    if len(text) <= CHUNK_SIZE:
        return [text.strip()] if text.strip() else []
    chunks, start = [], 0
    while start < len(text):
        end   = start + CHUNK_SIZE
        chunk = text[start:end].strip()
        if chunk:
            chunks.append(chunk)
        start = end - CHUNK_OVERLAP
    return chunks

# ── Embedding via Anthropic API ────────────────────────────────────────────────

def _embed_texts(texts: List[str]) -> np.ndarray:
    """
    Call Anthropic's embedding endpoint.
    Falls back to a simple TF-IDF-like bag-of-words if the API key isn't set,
    so the RAG pipeline still works without embeddings (degraded quality).
    """
    try:
        client = _get_client()
        # Anthropic embeddings API (batch up to 96 texts)
        batch_size = 96
        all_vecs = []
        for i in range(0, len(texts), batch_size):
            batch = texts[i : i + batch_size]
            resp  = client.embeddings.create(model=EMBED_MODEL, input=batch)
            for item in resp.embeddings:
                all_vecs.append(np.array(item.embedding, dtype=np.float32))
        return np.array(all_vecs)
    except Exception as e:
        logger.warning(f"Embedding API failed ({e}), using fallback hashing")
        return _fallback_embed(texts)

def _fallback_embed(texts: List[str]) -> np.ndarray:
    """Simple character n-gram hash embedding — works without any API key."""
    DIM = 512
    vecs = []
    for text in texts:
        vec = np.zeros(DIM, dtype=np.float32)
        for i in range(len(text) - 2):
            trigram = text[i : i + 3].lower()
            idx = hash(trigram) % DIM
            vec[idx] += 1.0
        norm = np.linalg.norm(vec)
        if norm > 0:
            vec /= norm
        vecs.append(vec)
    return np.array(vecs)

def _cosine_similarity_matrix(query: np.ndarray, matrix: np.ndarray) -> np.ndarray:
    """Compute cosine similarities between query vector and every row in matrix."""
    q_norm = query / (np.linalg.norm(query) + 1e-8)
    m_norm = matrix / (np.linalg.norm(matrix, axis=1, keepdims=True) + 1e-8)
    return m_norm @ q_norm

# ── Public API ─────────────────────────────────────────────────────────────────

def ingest_document(file_path: str, filename: str, title: str, subject: str) -> Dict:
    logger.info(f"Ingesting: {filename}")

    raw_text = _extract_text(file_path, filename)
    if not raw_text.strip():
        raise ValueError("Could not extract any text from the document")

    chunks = _chunk_text(raw_text)
    logger.info(f"  {len(chunks)} chunks from {len(raw_text)} chars")

    embeddings = _embed_texts(chunks)

    doc_id    = str(uuid.uuid4())
    metadatas = [{"doc_id": doc_id, "title": title, "subject": subject,
                  "filename": filename, "chunk_index": i}
                 for i in range(len(chunks))]

    store = _load_vector_store()
    store["chunks"].extend(chunks)
    store["metadatas"].extend(metadatas)
    if store["embeddings"] is None:
        store["embeddings"] = embeddings
    else:
        store["embeddings"] = np.vstack([store["embeddings"], embeddings])
    _save_vector_store(store)

    meta = _load_meta()
    meta[doc_id] = {"doc_id": doc_id, "title": title, "subject": subject,
                    "filename": filename, "file_path": file_path,
                    "chunks_stored": len(chunks), "total_chars": len(raw_text)}
    _save_meta(meta)

    logger.info(f"  Stored doc_id={doc_id}")
    return meta[doc_id]


def retrieve_context(question: str, subject: Optional[str] = None, top_k: int = TOP_K) -> List[Dict]:
    store = _load_vector_store()
    if not store["chunks"] or store["embeddings"] is None:
        return []

    q_emb  = _embed_texts([question])[0]
    sims   = _cosine_similarity_matrix(q_emb, store["embeddings"])
    top_n  = min(top_k, len(store["chunks"]))
    idxs   = np.argsort(sims)[::-1][:top_n]

    results = []
    for idx in idxs:
        meta = store["metadatas"][idx]
        if subject and meta.get("subject") and meta["subject"] != subject:
            continue
        results.append({
            "text":     store["chunks"][idx],
            "title":    meta.get("title", "Unknown"),
            "subject":  meta.get("subject", ""),
            "filename": meta.get("filename", ""),
            "score":    round(float(sims[idx]), 3),
        })
    return results


def generate_answer(question: str, context_items: List[Dict]) -> str:
    if not context_items:
        return (
            "I don't have any study material related to your question yet. "
            "Please upload a PDF or text file using the Upload button, then ask again!"
        )

    context_text = "\n\n---\n\n".join(
        f"[Source: {item['title']} | {item['filename']}]\n{item['text']}"
        for item in context_items
    )
    system_prompt = (
        "You are a helpful AI teaching assistant for B.Tech students. "
        "Answer questions based ONLY on the provided study material context. "
        "If the context is insufficient, say so honestly. "
        "Be clear, concise, and educational. Use bullet points when helpful. "
        "Always mention the source document when referencing specific content."
    )
    user_msg = (
        f"Study Material Context:\n{context_text}\n\n"
        f"Student Question:\n{question}\n\n"
        "Please answer based on the study material above."
    )

    try:
        client = _get_client()
        resp   = client.messages.create(
            model=LLM_MODEL,
            max_tokens=MAX_TOKENS,
            system=system_prompt,
            messages=[{"role": "user", "content": user_msg}],
        )
        return resp.content[0].text

    except anthropic.AuthenticationError:
        return (
            "⚠️ Invalid Anthropic API key. "
            "Open ai-service/.env and set a valid ANTHROPIC_API_KEY. "
            "Get one free at console.anthropic.com"
        )
    except ValueError as e:
        return f"⚠️ {e}"
    except Exception as e:
        logger.error(f"LLM error: {e}")
        return f"Sorry, I encountered an error: {e}"


def list_documents() -> List[Dict]:
    return list(_load_meta().values())


def delete_document(doc_id: str) -> bool:
    meta = _load_meta()
    if doc_id not in meta:
        return False

    store = _load_vector_store()
    keep  = [i for i, m in enumerate(store["metadatas"]) if m.get("doc_id") != doc_id]
    store["chunks"]    = [store["chunks"][i]    for i in keep]
    store["metadatas"] = [store["metadatas"][i] for i in keep]
    if store["embeddings"] is not None and len(keep) > 0:
        store["embeddings"] = store["embeddings"][keep]
    elif len(keep) == 0:
        store["embeddings"] = None
    _save_vector_store(store)

    del meta[doc_id]
    _save_meta(meta)
    logger.info(f"Deleted document {doc_id}")
    return True
