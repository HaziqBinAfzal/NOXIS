from pathlib import Path
from contextlib import asynccontextmanager
from threading import RLock
from typing import Any, Literal
import asyncio
import hashlib
import json
import os

import pandas as pd

from fastapi import (
    FastAPI,
    HTTPException,
    Query,
    Request
)

from fastapi.responses import JSONResponse
from starlette.middleware.trustedhost import (
    TrustedHostMiddleware
)
from starlette.concurrency import run_in_threadpool

from pydantic import BaseModel, Field, ConfigDict

from src.intelligence import NoxisIntelligence
from backend.store import CaseStore
from backend.telemetry import snapshot


ROOT = Path(__file__).resolve().parents[1]

MAX_BODY_BYTES = 2 * 1024 * 1024

LOCK = RLock()

ORIGINS = {
    "http://127.0.0.1:8878",
    "http://localhost:8878"
}

Priority = Literal["High", "Review", "Low"]
Status = Literal["Open", "Investigating", "Resolved"]


def read_report(path):

    return json.loads(
        (ROOT / path).read_text()
    )


@asynccontextmanager
async def lifespan(app):

    print("=== INITIALIZING NOXIS ===")

    app.state.engine = NoxisIntelligence(ROOT)

    database = os.environ.get(
        "NOXIS_DB",
        str(ROOT / ".local/noxis.sqlite3")
    )

    app.state.store = CaseStore(database)

    app.state.replay = pd.read_parquet(
        ROOT / "data/processed/test_strict.parquet"
    )

    metadata = read_report(
        "reports/preprocessing.json"
    )

    path = ROOT / "data/processed/test_strict.parquet"

    actual = hashlib.sha256(
        path.read_bytes()
    ).hexdigest()

    assert actual == metadata["splits"][
        "test_strict"
    ]["sha256"]

    app.state.capacity = asyncio.Semaphore(2)

    print("Intelligence engines: READY")
    print("Database: READY")
    print("Replay records:", len(app.state.replay))
    print("Inference device:", app.state.engine.device)
    print("NOXIS BACKEND READY")

    yield


app = FastAPI(
    title="NOXIS",
    description="Local network intelligence workstation",
    version="2.0.0",
    lifespan=lifespan,
    docs_url=None,
    redoc_url=None,
    openapi_url=None
)

app.add_middleware(
    TrustedHostMiddleware,
    allowed_hosts=[
        "localhost",
        "127.0.0.1",
        "testserver"
    ]
)



class LocalProtectionMiddleware:

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):

        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        headers = {
            k.lower(): v
            for k, v in scope.get("headers", [])
        }

        async def reject(status, detail):
            response = JSONResponse(
                {"detail": detail},
                status_code=status
            )
            await response(scope, receive, send)

        origin = headers.get(
            b"origin", b""
        ).decode("latin-1")

        if origin and origin not in ORIGINS:
            await reject(403, "Origin rejected")
            return

        if scope["method"] in {
            "POST", "PUT", "PATCH", "DELETE"
        }:

            if headers.get(b"x-noxis") != b"local":
                await reject(
                    403,
                    "Local request header required"
                )
                return

            length = headers.get(b"content-length")

            if length is not None:
                try:
                    size = int(length)
                except ValueError:
                    await reject(
                        400, "Invalid content length"
                    )
                    return

                if size < 0 or size > MAX_BODY_BYTES:
                    await reject(
                        413, "Request too large"
                    )
                    return

            chunks = []
            size = 0

            while True:

                message = await receive()

                if message["type"] == "http.disconnect":
                    return

                chunk = message.get("body", b"")
                size += len(chunk)

                if size > MAX_BODY_BYTES:
                    await reject(
                        413, "Request too large"
                    )
                    return

                chunks.append(chunk)

                if not message.get("more_body", False):
                    break

            body = b"".join(chunks)
            original_receive = receive
            delivered = False

            async def replay_receive():

                nonlocal delivered

                if not delivered:
                    delivered = True

                    return {
                        "type": "http.request",
                        "body": body,
                        "more_body": False
                    }

                return await original_receive()

            receive = replay_receive

        async def protected_send(message):

            if message["type"] == "http.response.start":

                response_headers = list(
                    message.get("headers", [])
                )

                response_headers.extend([
                    (b"cache-control", b"no-store"),
                    (b"x-content-type-options", b"nosniff"),
                    (b"x-frame-options", b"DENY"),
                    (b"referrer-policy", b"no-referrer")
                ])

                message["headers"] = response_headers

            await send(message)

        await self.app(
            scope, receive, protected_send
        )


app.add_middleware(LocalProtectionMiddleware)


class AnalyzeRequest(BaseModel):

    model_config = ConfigDict(extra="forbid")

    record: dict[str, Any]
    save: bool = True


class BatchRequest(BaseModel):

    model_config = ConfigDict(extra="forbid")

    records: list[dict[str, Any]] = Field(
        min_length=1,
        max_length=50
    )


class ReviewRequest(BaseModel):

    model_config = ConfigDict(extra="forbid")

    status: Status
    notes: str = Field(default="", max_length=4000)


class ReplayRequest(BaseModel):

    model_config = ConfigDict(extra="forbid")

    index: int = Field(ge=0)
    save: bool = False


def analyze_record(record):

    with LOCK:

        engine = app.state.engine

        normalized = engine.validate(record)

        cleaned = normalized.iloc[0].to_dict()

        result = engine.analyze(cleaned)

        return cleaned, result


async def run_analysis(record):

    async with app.state.capacity:

        try:

            return await run_in_threadpool(
                analyze_record,
                record
            )

        except (ValueError, TypeError, OverflowError) as exc:

            raise HTTPException(
                status_code=422,
                detail=str(exc)
            ) from exc


@app.get("/api/health")
def health():

    return {
        "status": "ready",
        "version": "2.0.0",
        "primary_engine":
            app.state.engine.primary.model_name,
        "device": str(app.state.engine.device),
        "features": len(app.state.engine.features),
        "classes": app.state.engine.classes,
        "mode": "local_research_workstation",
        "automatic_blocking": False
    }


@app.get("/api/schema")
def schema():

    engine = app.state.engine

    encoder = engine.primary.transformer \
        .named_transformers_["categorical"]

    return {
        "features": engine.features,
        "numerical": engine.meta["numerical_features"],
        "categorical": {
            name: list(values)
            for name, values in zip(
                engine.meta["categorical_features"],
                encoder.categories_
            )
        },
        "classes": engine.classes
    }


@app.get("/api/models")
def models():

    return {
        "v1_validation": read_report(
            "reports/classical_validation.json"
        ),
        "v1_evaluation": read_report(
            "reports/final_evaluation.json"
        ),
        "neural": read_report(
            "reports/neural_validation.json"
        ),
        "v2_validation": read_report(
            "reports/v2/classical_validation.json"
        ),
        "v2_evaluation": read_report(
            "reports/v2/final_evaluation.json"
        ),
        "anomaly": read_report(
            "reports/anomaly/metrics.json"
        )
    }


@app.get("/api/overview")
def overview():

    return {
        "cases": app.state.store.summary(),
        "dataset": read_report(
            "reports/dataset_inventory.json"
        ),
        "primary_model":
            app.state.engine.primary.model_name,
        "benchmark_comparison": read_report(
            "reports/v2/generation_comparison.json"
        ),
        "replay_records": len(app.state.replay),
        "replay_is_live_traffic": False
    }


@app.get("/api/telemetry")
def telemetry():

    return snapshot()


@app.post("/api/analyze")
async def analyze(payload: AnalyzeRequest):

    record, result = await run_analysis(
        payload.record
    )

    case = None

    if payload.save:

        case = await run_in_threadpool(
            app.state.store.create,
            record,
            result,
            "manual"
        )

    return {
        "analysis": result,
        "case": case
    }


@app.post("/api/batch")
async def batch(payload: BatchRequest):

    results = []

    for index, record in enumerate(payload.records):

        try:

            _, result = await run_analysis(record)

            results.append({
                "index": index,
                "status": "ok",
                "analysis": result
            })

        except HTTPException as exc:

            results.append({
                "index": index,
                "status": "invalid",
                "error": exc.detail
            })

    return {
        "count": len(results),
        "results": results
    }


@app.get("/api/replay")
def replay_info():

    return {
        "source": "UNSW-NB15 strict test partition",
        "records": len(app.state.replay),
        "live": False,
        "description": "Historical dataset replay"
    }


@app.get("/api/replay/{index}")
def replay_record(index: int):

    if not 0 <= index < len(app.state.replay):

        raise HTTPException(404, "Record not found")

    row = app.state.replay.iloc[index]

    return {
        "index": index,
        "record": row[
            app.state.engine.features
        ].to_dict(),
        "actual_class": row["attack_cat"],
        "source": "historical_dataset"
    }


@app.post("/api/replay/analyze")
async def replay_analyze(payload: ReplayRequest):

    sample = replay_record(payload.index)

    record, result = await run_analysis(
        sample["record"]
    )

    case = None

    if payload.save:

        case = await run_in_threadpool(
            app.state.store.create,
            record,
            result,
            f"replay:{payload.index}"
        )

    return {
        "index": payload.index,
        "actual_class": sample["actual_class"],
        "analysis": result,
        "case": case,
        "live": False
    }


@app.get("/api/cases")
def cases(
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    priority: Priority | None = None,
    status: Status | None = None
):

    return app.state.store.list(
        limit, offset, priority, status
    )


@app.get("/api/cases/{case_id}")
def case_detail(case_id: str):

    result = app.state.store.get(case_id)

    if result is None:
        raise HTTPException(404, "Case not found")

    return result


@app.patch("/api/cases/{case_id}")
def update_case(
    case_id: str,
    payload: ReviewRequest
):

    result = app.state.store.update(
        case_id,
        payload.status,
        payload.notes
    )

    if result is None:
        raise HTTPException(404, "Case not found")

    return result


@app.delete("/api/cases/{case_id}")
def delete_case(case_id: str):

    if not app.state.store.delete(case_id):
        raise HTTPException(404, "Case not found")

    return {"deleted": True}


@app.get("/api/cases/{case_id}/export")
def export_case(case_id: str):

    case = case_detail(case_id)

    return JSONResponse(
        {
            "format": "NOXIS-EVIDENCE-2.0",
            "case": case,
            "disclaimer":
                "Research decision support; human review required."
        },
        headers={
            "Content-Disposition":
                f'attachment; filename="noxis-{case_id}.json"'
        }
    )



# NOXIS FRONTEND MOUNT
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from starlette.middleware.base import BaseHTTPMiddleware


class FrontendFramePolicy(BaseHTTPMiddleware):

    async def dispatch(self, request, call_next):

        response = await call_next(request)

        if request.url.path == "/classic":

            response.headers["X-Frame-Options"] = "SAMEORIGIN"

            response.headers["Content-Security-Policy"] = (
                "frame-ancestors 'self'"
            )

        return response


app.add_middleware(FrontendFramePolicy)

app.mount(
    "/assets",
    StaticFiles(directory=ROOT / "monolith/dist/assets"),
    name="monolith_assets"
)

app.mount(
    "/classic-assets",
    StaticFiles(directory=ROOT / "frontend"),
    name="classic_assets"
)


@app.get("/", include_in_schema=False)
def frontend_home():

    return FileResponse(
        ROOT / "monolith/dist/index.html",
        headers={"Cache-Control": "no-store"}
    )


@app.get("/classic", include_in_schema=False)
def classic_home():

    return FileResponse(
        ROOT / "frontend/index.html"
    )


# NOXIS LIVE NETWORK
from backend.live_network import router as live_network_router
app.include_router(live_network_router)


# NOXIS LIVE AI ROUTER
from backend.live_ai import router as live_ai_router
app.include_router(live_ai_router)
