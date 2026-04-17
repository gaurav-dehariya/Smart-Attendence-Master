"""
Face Recognition Router
Endpoints for registering student faces and recognising them in class photos.
"""

import os
import shutil
import uuid
from pathlib import Path
from typing import List

from fastapi import APIRouter, File, UploadFile, Form, HTTPException
from loguru import logger

from services.face_service import (
    register_student_faces,
    recognize_faces_in_image,
    retrain_student,
    get_registered_students,
)

router    = APIRouter()
UPLOAD_DIR = Path("./data/uploads")


def _save_upload(file: UploadFile, sub_dir: str) -> str:
    """Save an uploaded file and return its absolute path."""
    dest_dir = UPLOAD_DIR / sub_dir
    dest_dir.mkdir(parents=True, exist_ok=True)
    # Use a UUID filename to avoid collisions / special characters
    ext       = Path(file.filename or "img.jpg").suffix or ".jpg"
    filename  = f"{uuid.uuid4().hex}{ext}"
    dest_path = dest_dir / filename
    with open(dest_path, "wb") as f:
        shutil.copyfileobj(file.file, f)
    return str(dest_path)


# ── POST /face/register ───────────────────────────────────────────────────────
@router.post("/register")
async def register_faces(
    student_id:  str = Form(...),
    roll_number: str = Form(...),
    name:        str = Form(""),
    images: List[UploadFile] = File(...),
):
    """
    Accept multiple face images for a student and store their embeddings.
    Called by the Node.js backend after images are saved on the Node side.
    """
    if not images:
        raise HTTPException(status_code=400, detail="No images provided")

    image_paths = []
    for img in images:
        path = _save_upload(img, f"students/{student_id}")
        image_paths.append(path)
        logger.info(f"  Saved: {path}")

    result = register_student_faces(
        student_id=student_id,
        roll_number=roll_number,
        name=name,
        image_paths=image_paths,
    )

    if not result["success"]:
        raise HTTPException(status_code=422, detail=result["message"])
    return result


# ── POST /face/recognize ──────────────────────────────────────────────────────
@router.post("/recognize")
async def recognize_faces(
    image:  UploadFile = File(...),
    class_: str        = Form("", alias="class"),
):
    """
    Accept a class-group photo, detect all faces, return recognised roll numbers.
    """
    image_path = _save_upload(image, "class_photos")
    try:
        result = recognize_faces_in_image(image_path=image_path, class_filter=class_)
        return result
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"Recognition error: {e}")
        raise HTTPException(status_code=500, detail=f"Recognition failed: {e}")


# ── POST /face/retrain/{student_id} ──────────────────────────────────────────
@router.post("/retrain/{student_id}")
async def retrain(student_id: str):
    result = retrain_student(student_id)
    if not result["success"]:
        raise HTTPException(status_code=404, detail=result["message"])
    return result


# ── GET /face/registered ──────────────────────────────────────────────────────
@router.get("/registered")
async def registered_students():
    return {"students": get_registered_students()}
