#!/usr/bin/env bash

set -euo pipefail

cd "$(dirname "$0")/.."

export OPENBLAS_NUM_THREADS=2
export OMP_NUM_THREADS=4

echo "======================================"
echo " N O X I S"
echo " PRECISION THREAT ANALYSIS"
echo "======================================"
echo " Backend: http://127.0.0.1:8878"
echo " Health:  http://127.0.0.1:8878/api/health"
echo "======================================"

exec .venv/bin/python -m uvicorn \
  backend.api:app \
  --host 127.0.0.1 \
  --port 8878 \
  --workers 1
