#!/usr/bin/env bash
# AgroVault Full-Stack Launcher
# Starts:
#   1. Python FastAPI AI Spoilage Predictor (http://localhost:8000)
#   2. Java Spring Boot REST API           (http://localhost:8080)
#   3. React Three Fiber 3D Frontend       (http://localhost:5173)

set -e

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"

if [ -d "/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home" ]; then
    export JAVA_HOME="/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home"
    export PATH="$JAVA_HOME/bin:$PATH"
fi

cleanup() {
    echo ""
    echo "Shutting down AgroVault Full-Stack services..."
    kill ${AI_PID:-} ${API_PID:-} ${UI_PID:-} 2>/dev/null || true
    exit 0
}
trap cleanup INT TERM

echo "=== [1/3] Starting Python FastAPI AI Service (:8000) ==="
"$PROJECT_DIR/ai-service/.venv/bin/uvicorn" app:app --app-dir "$PROJECT_DIR/ai-service" --port 8000 &
AI_PID=$!

echo "=== [2/3] Starting Spring Boot REST API (:8080) ==="
(cd "$PROJECT_DIR/backend" && mvn spring-boot:run) &
API_PID=$!

echo "=== [3/3] Starting React Three Fiber 3D Frontend (:5173) ==="
(cd "$PROJECT_DIR/frontend" && npm run dev) &
UI_PID=$!

echo ""
echo "AgroVault Full-Stack is launching!"
echo "  -> 3D Frontend : http://localhost:5173"
echo "  -> Java API    : http://localhost:8080/api/v1/health"
echo "  -> Python AI   : http://localhost:8000/docs"
echo "Press Ctrl+C to stop all services."

wait
