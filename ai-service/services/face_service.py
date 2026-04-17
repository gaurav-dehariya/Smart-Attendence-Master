"""
Face Recognition Service — Mac M1 Compatible
Uses mediapipe (face detection) + OpenCV + numpy cosine similarity.
NO dlib, NO cmake, NO face_recognition library needed.
"""

import os
import pickle
from pathlib import Path
from typing import List, Dict, Optional

import numpy as np
import cv2
from loguru import logger
import mediapipe as mp

EMBEDDINGS_DIR = Path(os.getenv("EMBEDDINGS_DIR", "./data/embeddings"))
THRESHOLD      = float(os.getenv("FACE_RECOGNITION_THRESHOLD", "0.75"))
FACE_SIZE      = 128   # pixels to resize each cropped face to

_mp_face_detection = None

def _get_detector():
    global _mp_face_detection
    if _mp_face_detection is None:
        _mp_face_detection = mp.solutions.face_detection.FaceDetection(
            model_selection=1,
            min_detection_confidence=0.5,
        )
        logger.info("mediapipe face detector initialised")
    return _mp_face_detection

def _load_image_rgb(path: str) -> Optional[np.ndarray]:
    img = cv2.imread(path)
    if img is None:
        logger.warning(f"Could not read image: {path}")
        return None
    return cv2.cvtColor(img, cv2.COLOR_BGR2RGB)

def _detect_faces(rgb: np.ndarray) -> List[Dict]:
    detector = _get_detector()
    h, w = rgb.shape[:2]
    result = detector.process(rgb)
    boxes = []
    if result.detections:
        for det in result.detections:
            bbox = det.location_data.relative_bounding_box
            x  = max(0, int(bbox.xmin * w))
            y  = max(0, int(bbox.ymin * h))
            bw = min(int(bbox.width  * w), w - x)
            bh = min(int(bbox.height * h), h - y)
            if bw > 10 and bh > 10:
                boxes.append({"x": x, "y": y, "w": bw, "h": bh})
    return boxes

def _face_to_embedding(rgb: np.ndarray, box: Dict) -> np.ndarray:
    x, y, w, h = box["x"], box["y"], box["w"], box["h"]
    face = rgb[y: y + h, x: x + w]
    face = cv2.resize(face, (FACE_SIZE, FACE_SIZE))
    face_grey = cv2.cvtColor(face, cv2.COLOR_RGB2GRAY)
    vec = face_grey.flatten().astype(np.float32)
    norm = np.linalg.norm(vec)
    if norm > 0:
        vec /= norm
    return vec

def _cosine_similarity(a: np.ndarray, b: np.ndarray) -> float:
    return float(np.dot(a, b))

def _student_pkl(student_id: str) -> Path:
    return EMBEDDINGS_DIR / f"{student_id}.pkl"

def _load_all_embeddings() -> Dict[str, Dict]:
    db = {}
    for pkl in EMBEDDINGS_DIR.glob("*.pkl"):
        try:
            with open(pkl, "rb") as f:
                data = pickle.load(f)
            db[data["student_id"]] = data
        except Exception as e:
            logger.warning(f"Skipping bad pkl {pkl}: {e}")
    return db

def register_student_faces(student_id: str, roll_number: str, name: str, image_paths: List[str]) -> Dict:
    EMBEDDINGS_DIR.mkdir(parents=True, exist_ok=True)
    embeddings: List[np.ndarray] = []
    for path in image_paths:
        rgb = _load_image_rgb(path)
        if rgb is None:
            continue
        boxes = _detect_faces(rgb)
        if not boxes:
            logger.warning(f"No face detected in {path}")
            continue
        best = max(boxes, key=lambda b: b["w"] * b["h"])
        emb  = _face_to_embedding(rgb, best)
        embeddings.append(emb)
        logger.debug(f"  Encoded face from {Path(path).name}")
    if not embeddings:
        return {"success": False, "encodings_count": 0,
                "message": "No faces detected. Use clear, front-facing photos."}
    data = {"student_id": student_id, "roll_number": roll_number,
            "name": name, "embeddings": embeddings}
    with open(_student_pkl(student_id), "wb") as f:
        pickle.dump(data, f)
    logger.info(f"Stored {len(embeddings)} embeddings for {roll_number}")
    return {"success": True, "encodings_count": len(embeddings),
            "message": f"Registered {len(embeddings)} face embedding(s)"}

def recognize_faces_in_image(image_path: str, class_filter: Optional[str] = None) -> Dict:
    rgb = _load_image_rgb(image_path)
    if rgb is None:
        raise FileNotFoundError(f"Cannot load image: {image_path}")
    boxes = _detect_faces(rgb)
    logger.info(f"Detected {len(boxes)} face(s) in class photo")
    if not boxes:
        return {"recognized": [], "details": [], "face_count": 0, "unknown_count": 0}
    db = _load_all_embeddings()
    if not db:
        return {"recognized": [], "details": [], "face_count": len(boxes), "unknown_count": len(boxes)}
    known_embs: List[np.ndarray] = []
    known_meta: List[Dict] = []
    for sdata in db.values():
        for emb in sdata["embeddings"]:
            known_embs.append(emb)
            known_meta.append({"student_id": sdata["student_id"],
                                "roll_number": sdata["roll_number"],
                                "name": sdata["name"]})
    recognized_rolls: List[str] = []
    details: List[Dict] = []
    unknown_count = 0
    for box in boxes:
        emb = _face_to_embedding(rgb, box)
        sims = [_cosine_similarity(emb, k) for k in known_embs]
        best_idx = int(np.argmax(sims))
        best_sim = sims[best_idx]
        if best_sim >= THRESHOLD:
            meta = known_meta[best_idx]
            roll = meta["roll_number"]
            if roll not in recognized_rolls:
                recognized_rolls.append(roll)
                details.append({"roll_number": roll, "name": meta["name"],
                                 "student_id": meta["student_id"],
                                 "confidence": round(best_sim, 3), "bbox": box})
        else:
            unknown_count += 1
            details.append({"roll_number": "UNKNOWN", "name": "Unknown",
                             "student_id": None, "confidence": round(best_sim, 3), "bbox": box})
    logger.info(f"Recognised {len(recognized_rolls)}, unknown {unknown_count}")
    return {"recognized": recognized_rolls, "details": details,
            "face_count": len(boxes), "unknown_count": unknown_count}

def retrain_student(student_id: str) -> Dict:
    pkl = _student_pkl(student_id)
    if not pkl.exists():
        return {"success": False, "message": "No embeddings found"}
    with open(pkl, "rb") as f:
        data = pickle.load(f)
    return {"success": True, "encodings_count": len(data.get("embeddings", [])),
            "message": "Embeddings are up to date"}

def get_registered_students() -> List[Dict]:
    result = []
    for pkl in EMBEDDINGS_DIR.glob("*.pkl"):
        try:
            with open(pkl, "rb") as f:
                data = pickle.load(f)
            result.append({"student_id": data["student_id"], "roll_number": data["roll_number"],
                            "name": data["name"], "encodings": len(data.get("embeddings", []))})
        except Exception:
            pass
    return result
