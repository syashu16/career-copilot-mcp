#!/bin/bash

echo "Starting Career Copilot MCP Server..."
echo

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "ERROR: Node.js is not installed or not in PATH"
    echo "Please install Node.js from https://nodejs.org/"
    echo
    exit 1
fi

# Check if dependencies are installed
if [ ! -d "node_modules" ]; then
    echo "Installing dependencies..."
    npm install
    if [ $? -ne 0 ]; then
        echo "ERROR: Failed to install dependencies"
        exit 1
    fi
    echo
fi

# Check if TypeScript is compiled
if [ ! -d "dist" ]; then
    echo "Building TypeScript..."
    npm run build
    if [ $? -ne 0 ]; then
        echo "ERROR: Failed to build TypeScript"
        exit 1
    fi
    echo
fi

# Start the server
echo "Starting server on http://localhost:3000"
echo "Press Ctrl+C to stop the server"
echo
npm start