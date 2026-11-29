import asyncio
import json
import os
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter
from fastapi.responses import StreamingResponse

router = APIRouter(prefix="/api/live", tags=["Live Network"])

SENSOR_PATH = Path(os.environ.get(
    "NOXIS_SENSOR_PATH",
    "/mnt/c/Users/HAZIQ/AppData/Local/"
    "NOXIS/sensor/live-network.json"
))

STALE_SECONDS = 15


def snapshot():
    try:
        if SENSOR_PATH.stat().st_size > 4 * 1024 * 1024:
            raise ValueError("Sensor snapshot too large")

        data = json.loads(
            SENSOR_PATH.read_text(encoding="utf-8-sig")
        )

        if not isinstance(data, dict):
            raise ValueError("Invalid snapshot")

        if data.get("schema_version") != 1:
            raise ValueError("Unsupported sensor schema")

        if data.get("source") != "windows_native_sensor":
            raise ValueError("Unexpected sensor source")

        timestamp = datetime.fromisoformat(data["timestamp"])

        if timestamp.tzinfo is None:
            raise ValueError("Missing timestamp timezone")

        age = (
            datetime.now(timezone.utc) - timestamp
        ).total_seconds()

        if not 0 <= age < STALE_SECONDS:
            return {
                "status": "stale",
                "live": False,
                "age_seconds": round(age, 3),
                "ai_classification": False,
                "snapshot": None
            }

        for key in ("traffic", "network"):
            if not isinstance(data[key], dict):
                raise ValueError("Invalid sensor data")

        if not isinstance(data["connections"], list):
            raise ValueError("Invalid connection list")

        return {
            "status": "live",
            "live": True,
            "age_seconds": round(age, 3),
            "ai_classification": False,
            "snapshot": data
        }

    except (
        OSError,
        ValueError,
        KeyError,
        TypeError
    ):
        return {
            "status": "unavailable",
            "live": False,
            "age_seconds": None,
            "ai_classification": False,
            "snapshot": None
        }


@router.get("/snapshot")
def live_snapshot():
    return snapshot()


@router.get("/stream")
async def live_stream():

    async def events():

        while True:

            data = await asyncio.to_thread(snapshot)

            yield (
                "event: network\n"
                "data: " + json.dumps(data) + "\n\n"
            )

            await asyncio.sleep(1)

    return StreamingResponse(
        events(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-store",
            "X-Accel-Buffering": "no"
        }
    )
