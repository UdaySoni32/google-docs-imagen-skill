# Imagen-Doc CLI

🎨 **AI Image Generation & Document Creation CLI for Coding Agents**

Generate images using AI (Google Imagen, DALL-E 3, Stability AI) and automatically insert them into Word documents, Google Docs, Markdown, HTML, and more.

Designed for AI coding agents like **Claude Code**, **Cursor**, **Aug Code**, and any CLI-using agent.

---

## Features

- 🤖 **Multiple AI Providers** - Google Imagen, OpenAI DALL-E 3, Stability AI, Replicate
- 📄 **Document Formats** - Word (.docx), Google Docs, Markdown, HTML, PDF, PowerPoint
- 🔗 **Agent-Friendly** - JSON input/output for easy AI integration
- 📦 **Batch Processing** - Generate multiple images or documents at once
- 🔧 **Configurable** - Per-project configs, environment variables, .env support
- 💻 **Interactive Mode** - Manual use with menu interface

---

## Quick Start

### Installation

```bash
# Clone or download the project
git clone <repo-url>
cd imagen-doc-cli

# Install dependencies
npm install

# Link for CLI use
npm link
```

### Generate Your First Image

```bash
# Set your API key
export OPENAI_API_KEY=sk-...

# Generate an image
imagen-doc generate "a cute cat sitting on a windowsill"

# Save to specific file
imagen-doc generate "a sunset over mountains" -o sunset.png
```

### Create a Document with Images

```bash
# Create Word document with AI-generated image
imagen-doc create-doc "My Travel Blog" \
  -f docx \
  -i "Eiffel Tower at night"

# Create Markdown with multiple images
imagen-doc create-doc "Product Guide" \
  -f md \
  -i "screenshot,diagram,chart"
```

---

## For AI Coding Agents

This CLI is optimized for AI agents. Use the `agent` subcommand for JSON I/O:

```bash
# Generate image (returns JSON)
imagen-doc agent generate '{"prompt":"a robot"}'

# Create document with images
imagen-doc agent create-document '{
  "title": "My Report",
  "sections": [
    {"title": "Introduction", "content": "...", "imagePrompt": "abstract background"},
    {"title": "Results", "content": "...", "imagePrompt": "growth chart"}
  ],
  "format": "docx"
}'

# Pipe JSON input (useful for agent pipelines)
echo '{"action":"generate","params":{"prompt":"a cat"}}' | imagen-doc pipe
```

### Available Agent Actions

| Action | Description |
|--------|-------------|
| `generate` | Generate an image |
| `create-document` | Create a document with images |
| `add-image` | Add image to existing document |
| `batch-generate` | Generate multiple images |
| `batch-create` | Create multiple documents |
| `info` | Get available actions |

---

## Commands

### generate

Generate an AI image.

```bash
imagen-doc generate [prompt] [options]

Options:
  -o, --output <path>      Output file path
  -p, --provider <name>    Provider: imagen|dalle|stability
  -s, --size <size>        Image size (256, 512, 1024)
  -r, --aspect-ratio <r>  Aspect ratio (1:1, 16:9, 9:16)
  -n, --count <num>        Number of images
```

### create-doc

Create a document with optional images.

```bash
imagen-doc create-doc [title] [options]

Options:
  -f, --format <fmt>       Format: docx|md|html|pdf|pptx
  -o, --output <path>      Output file path
  -i, --images <prompts>   Comma-separated image prompts
  -t, --template <name>    Template: report|article|blog
  --sections <json>        JSON sections array
```

### add-image

Add an image to an existing document.

```bash
imagen-doc add-image <document> [prompt] [options]

Options:
  -p, --position <pos>     Position: start|end|page
  -s, --size <width>        Image width in inches
  --caption <text>         Add caption
  --align <align>          Alignment: left|center|right
```

### batch

Process multiple items in parallel.

```bash
imagen-doc batch <type> <input>

Types:
  images      Generate multiple images
  documents   Create multiple documents

Examples:
  imagen-doc batch images prompts.json
  imagen-doc batch images "cat,dog,bird"
  imagen-doc batch documents docs.json -o ./output
```

### setup

Interactive setup wizard.

```bash
imagen-doc setup [options]

Options:
  --check     Check current configuration
```

### config

View and modify configuration.

```bash
imagen-doc config [action] [key] [value]

Actions:
  list        Show all config (default)
  get <key>   Get a specific value
  set <key>   Set a value
  delete <k>  Delete a value
  reset       Reset to defaults

Examples:
  imagen-doc config list
  imagen-doc config get openai.apiKey
  imagen-doc config set defaultFormat docx
```

### interactive

Start interactive mode with menu.

```bash
imagen-doc interactive
imagen-doc i
```

---

## Configuration

### Config File (.imagen-doc.json)

```json
{
  "imageProvider": "dalle",
  "google": {
    "projectId": "my-project",
    "location": "us-central1"
  },
  "openai": {
    "apiKey": "sk-..."
  },
  "stability": {
    "apiKey": "sk-..."
  },
  "defaultFormat": "docx",
  "defaultImageWidth": 5
}
```

### Environment Variables

```bash
# Image provider
OPENAI_API_KEY=sk-...
GOOGLE_PROJECT_ID=my-project
STABILITY_API_KEY=sk-...
REPLICATE_API_KEY=r8_...

# Settings
IMAGE_PROVIDER=dalle
OUTPUT_DIR=./output
VERBOSE=true
```

### Config Locations

1. `./.imagen-doc.json` (project root)
2. `./.imagen-doc/config.json`
3. `~/.config/imagen-doc/config.json`
4. `~/.imagen-doc-config.json`

---

## API Keys Required

### OpenAI DALL-E 3 (Recommended - Easiest Setup)
- Get key at: https://platform.openai.com/api-keys
- Cost: ~$0.04-0.12 per image

### Google Imagen (via Vertex AI)
- Requires Google Cloud Project
- Enable Vertex AI API
- Create service account with AI Platform User role
- Cost: ~$0.02-0.10 per image

### Stability AI
- Get key at: https://platform.stability.ai/
- Cost: Varies by model

---

## Integration Examples

### Claude Code

```javascript
// In Claude Code, use shell tool
const imageResult = await cliTool('imagen-doc', [
  'agent', 'generate',
  JSON.stringify({ prompt: 'a modern office' })
]);
const { success, base64 } = JSON.parse(imageResult);
```

### Cursor / VS Code

```bash
# Add to tasks.json for quick access
{
  "label": "Generate Image",
  "command": "imagen-doc generate",
  "args": ["${input:imagePrompt}"]
}
```

### Make (Integromat) / Zapier

Use the web app URL from:
```bash
# Deploy as web app (coming soon)
imagen-doc deploy
```

---

## Examples

### Generate and save image

```bash
imagen-doc generate "a futuristic city" -o city.png -p dalle
```

### Create Word document with image

```bash
imagen-doc create-doc "User Guide" -f docx -i "software interface screenshot"
```

### Create rich Markdown document

```bash
cat > sections.json << 'EOF'
[
  {"title": "Introduction", "content": "...", "imagePrompt": "team photo"},
  {"title": "Features", "content": "...", "imagePrompt": "feature diagram"},
  {"title": "Pricing", "content": "...", "imagePrompt": "price table"}
]
EOF

imagen-doc create-doc "Product Documentation" -f md --sections "$(cat sections.json)"
```

### Batch generate images

```bash
echo '["red car","blue car","green car"]' > cars.json
imagen-doc batch images cars.json -o ./car-images
```

### Create presentation with images

```bash
imagen-doc create-doc "Quarterly Report" \
  -f pptx \
  --sections '[{"title":"Q1 Results","imagePrompt":"growth graph"},{"title":"Q2 Goals","imagePrompt":"target"}]'
```

---

## Development

```bash
# Run from source
node src/cli.js generate "a test image"

# Run tests
npm test

# Link for CLI testing
npm link
```

---

## Troubleshooting

### "API key required"
Set your API key:
```bash
export OPENAI_API_KEY=sk-...
```

### "Provider not supported"
Use: `imagen-doc generate -p dalle` (not `-p openai`)

### "Image not generated"
Check your API key is valid and has credits.

### "Config not found"
Run `imagen-doc setup` to create a config file.

---

## License

MIT License

---

Made for AI coding agents 🤖