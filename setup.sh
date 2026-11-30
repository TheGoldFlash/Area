#!/bin/sh
set -e
cd "$(git rev-parse --show-toplevel)"

step() { printf '\n==> %s\n' "$1"; }

step "Git hooks"
git config core.hooksPath .githooks
chmod +x .githooks/*

step "Env file"
if [ -f .env.example ] && [ ! -f .env ]; then
    cp .env.example .env
    echo "Created .env from .env.example. Fill in the values."
else
    echo "Skipped (.env exists or no .env.example)."
fi

step "Node dependencies"
if [ -f package.json ]; then
    npm install
else
    echo "Skipped (no package.json yet)."
fi

step "Docker"
if command -v docker >/dev/null 2>&1; then
    docker --version
else
    echo "Warning: Docker not found. Install it before running the project."
fi

# Add new steps above this line.
printf '\nSetup done.\n'