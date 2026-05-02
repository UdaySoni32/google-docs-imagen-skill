#!/bin/bash

# ===========================================
# Imagen-Doc CLI Setup Script
# ===========================================

set -e

echo "🎨 Imagen-Doc CLI Setup"
echo "======================"
echo

# Check Node.js
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is required but not installed."
    echo "   Install from: https://nodejs.org/"
    exit 1
fi

echo "✓ Node.js $(node --version) found"

# Install dependencies
echo
echo "📦 Installing dependencies..."
npm install

# Create .imagen-doc.json if it doesn't exist
if [ ! -f .imagen-doc.json ]; then
    echo
    echo "📝 Creating config file..."
    cp config.example.json .imagen-doc.json
    echo
    echo "⚠️  Please edit .imagen-doc.json and add your API key:"
    echo "   - OPENAI_API_KEY for DALL-E"
    echo "   - or GOOGLE_PROJECT_ID for Imagen"
    echo "   - or STABILITY_API_KEY for Stability AI"
fi

# Link CLI
echo
echo "🔗 Linking CLI..."
npm link

echo
echo "✅ Setup complete!"
echo
echo "Next steps:"
echo "  1. Edit .imagen-doc.json and add your API key"
echo "  2. Run: imagen-doc setup --check"
echo "  3. Try: imagen-doc generate \"a test image\""
echo