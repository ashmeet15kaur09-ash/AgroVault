#!/usr/bin/env bash
# FreshLink Build Script
# Compiles all Java source files with the MySQL JDBC connector on classpath

set -e

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"

echo "=== Building FreshLink (CA3 Java Console Application) ==="

# Find a working javac
JAVAC_CMD=""
if javac -version >/dev/null 2>&1; then
    JAVAC_CMD="javac"
elif [ -x "/opt/homebrew/opt/openjdk@17/bin/javac" ]; then
    JAVAC_CMD="/opt/homebrew/opt/openjdk@17/bin/javac"
elif [ -x "/opt/homebrew/opt/openjdk/bin/javac" ]; then
    JAVAC_CMD="/opt/homebrew/opt/openjdk/bin/javac"
elif [ -d "/Library/Java/JavaVirtualMachines" ]; then
    for jvm in /Library/Java/JavaVirtualMachines/*/Contents/Home/bin/javac; do
        if [ -x "$jvm" ]; then
            JAVAC_CMD="$jvm"
            break
        fi
    done
fi

if [ -z "$JAVAC_CMD" ]; then
    echo "[ERROR] Working javac not found. Please ensure Java JDK is installed."
    exit 1
fi

mkdir -p out
$JAVAC_CMD -cp "lib/mysql-connector-j-8.3.0.jar:src" -d out $(find src -name "*.java")

echo "[SUCCESS] Build complete! Class files generated in out/"
