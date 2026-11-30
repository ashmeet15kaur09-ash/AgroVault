#!/usr/bin/env bash
# AgroVault Execution Script
# Launches the AgroVault terminal application

set -e

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"

# Find a working java runtime
JAVA_CMD=""
if java -version >/dev/null 2>&1; then
    JAVA_CMD="java"
elif [ -x "/opt/homebrew/opt/openjdk@17/bin/java" ]; then
    JAVA_CMD="/opt/homebrew/opt/openjdk@17/bin/java"
elif [ -x "/opt/homebrew/opt/openjdk/bin/java" ]; then
    JAVA_CMD="/opt/homebrew/opt/openjdk/bin/java"
elif [ -d "/Library/Java/JavaVirtualMachines" ]; then
    for jvm in /Library/Java/JavaVirtualMachines/*/Contents/Home/bin/java; do
        if [ -x "$jvm" ]; then
            JAVA_CMD="$jvm"
            break
        fi
    done
fi

if [ -z "$JAVA_CMD" ]; then
    echo "[ERROR] Working java runtime not found. Please ensure Java JRE/JDK is installed."
    exit 1
fi

if [ ! -d "out" ] || [ -z "$(ls -A out 2>/dev/null)" ]; then
    echo "Class files not found. Compiling first..."
    ./build.sh
fi

$JAVA_CMD -cp "lib/mysql-connector-j-8.3.0.jar:out" main.Main
