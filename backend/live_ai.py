import json
import time

from pathlib import Path
from fastapi import APIRouter

router = APIRouter()

ROOT = Path(__file__).resolve().parents[1]

@router.get("/api/live/ai")
def live_ai():
    path = ROOT / ".local/live-ai.json"

    try:
        if path.stat().st_size > 2 * 1024 * 1024:
            return {"status": "invalid", "result": None}

        result = json.loads(path.read_text())

        age = time.time() - float(
            result["capture_age_reference"]
        )

        if not 0 <= age <= 60:
            return {
                "status": "stale",
                "result": None
            }

        return {
            "status": "live",
            "experimental": True,
            "age_seconds": round(age, 2),
            "result": result
        }

    except (OSError, ValueError, KeyError, TypeError):
        return {
            "status": "awaiting_capture",
            "result": None
        }
