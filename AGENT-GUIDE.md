# Agent Integration Guide

This guide shows how to integrate **imagen-doc-cli** with AI coding agents like Claude Code, Cursor, Aug Code, and others.

---

## Quick Integration

### 1. Install and Configure

```bash
# In the project directory
npm install

# Copy config and add your API key
cp config.example.json .imagen-doc.json
# Edit .imagen-doc.json and add your OPENAI_API_KEY

# Or use environment variable
export OPENAI_API_KEY=sk-...
```

### 2. Test the CLI

```bash
# Generate a test image
node src/cli.js generate "a red circle" -o test.png

# Create a test document
node src/cli.js create-doc "Test Report" -f docx -i "a chart"
```

---

## Claude Code Integration

### Method 1: Shell Tool

Add to your Claude Code configuration:

```json
{
  "tools": {
    "imagen-doc": {
      "command": "node /path/to/imagen-doc-cli/src/cli.js",
      "description": "Generate AI images and create documents",
      "args": true
    }
  }
}
```

### Method 2: Direct Shell Calls

```javascript
// Generate image
const imageResult = await runCommand(
  'node', 
  ['src/cli.js', 'agent', 'generate', JSON.stringify({ prompt: 'a robot' })]
);
const { success, base64, path } = JSON.parse(imageResult.stdout);
console.log('Image saved to:', path);

// Create document with image
const docResult = await runCommand(
  'node',
  ['src/cli.js', 'agent', 'create-document', JSON.stringify({
    title: 'Analysis Report',
    sections: [
      { title: 'Overview', content: '...', imagePrompt: 'data visualization' },
      { title: 'Results', content: '...', imagePrompt: 'bar chart' }
    ],
    format: 'docx'
  })]
);
const { success, path: docPath } = JSON.parse(docResult.stdout);
console.log('Document saved to:', docPath);
```

### Method 3: Pipe Input (Recommended for Agents)

```javascript
// Create a temp file with the request
import { writeFileSync } from 'fs';
import { execSync } from 'child_process';

const request = {
  action: 'generate',
  params: { prompt: 'an architectural blueprint' }
};

writeFileSync('/tmp/imagen-request.json', JSON.stringify(request));
const output = execSync('node src/cli.js pipe < /tmp/imagen-request.json', { encoding: 'utf-8' });
const result = JSON.parse(output);
```

---

## Cursor / VS Code Integration

### Tasks Configuration

Add to `.vscode/tasks.json`:

```json
{
  "version": "2.0.0",
  "tasks": [
    {
      "label": "Generate Image",
      "type": "shell",
      "command": "node src/cli.js generate",
      "args": ["${input:imagePrompt}"],
      "problemMatcher": []
    },
    {
      "label": "Create Document",
      "type": "shell", 
      "command": "node src/cli.js create-doc",
      "args": [
        "${input:docTitle}",
        "-f", "${input:docFormat}",
        "-i", "${input:imagePrompts}"
      ],
      "problemMatcher": []
    }
  ],
  "inputs": [
    {
      "id": "imagePrompt",
      "type": "promptString",
      "description": "Image description"
    },
    {
      "id": "docTitle",
      "type": "promptString", 
      "description": "Document title",
      "default": "Report"
    },
    {
      "id": "docFormat",
      "type": "pickString",
      "options": ["docx", "md", "html", "pdf"],
      "default": "docx"
    },
    {
      "id": "imagePrompts",
      "type": "promptString",
      "description": "Comma-separated image prompts (optional)"
    }
  ]
}
```

### Extension Integration

Create a custom extension that wraps the CLI:

```javascript
// extension.js
const { execSync } = require('child_process');
const path = require('path');

function generateImage(prompt, options = {}) {
  const args = ['generate', prompt];
  if (options.output) args.push('-o', options.output);
  if (options.provider) args.push('-p', options.provider);
  
  const result = execSync(`node ${__dirname}/cli.js ${args.join(' ')}`, {
    encoding: 'utf-8'
  });
  return JSON.parse(result);
}

function createDocument(title, options = {}) {
  const args = ['create-doc', title];
  if (options.format) args.push('-f', options.format);
  if (options.images) args.push('-i', options.images.join(','));
  
  const result = execSync(`node ${__dirname}/cli.js ${args.join(' ')}`, {
    encoding: 'utf-8'
  });
  return JSON.parse(result);
}

module.exports = { generateImage, createDocument };
```

---

## Aug Code Integration

```python
import subprocess
import json

def generate_image(prompt: str, output: str = None, provider: str = "dalle") -> dict:
    """Generate an image using the CLI"""
    args = ["node", "src/cli.js", "agent", "generate"]
    args.append(json.dumps({"prompt": prompt, "provider": provider}))
    
    if output:
        args.append("-o")
        args.append(output)
    
    result = subprocess.run(args, capture_output=True, text=True)
    return json.loads(result.stdout)

def create_document(title: str, sections: list, format: str = "docx") -> dict:
    """Create a document with images"""
    request = {
        "action": "create-document",
        "params": {
            "title": title,
            "sections": sections,
            "format": format
        }
    }
    
    result = subprocess.run(
        ["node", "src/cli.js", "pipe"],
        input=json.dumps(request),
        capture_output=True,
        text=True
    )
    return json.loads(result.stdout)

# Example usage
result = create_document("My Report", [
    {"title": "Intro", "content": "...", "imagePrompt": "a graph"},
    {"title": "Conclusion", "content": "...", "imagePrompt": "a checkmark"}
])
print(f"Document created: {result['path']}")
```

---

## LangChain Agent Integration

```python
from langchain.tools import tool
import subprocess
import json

@tool
def generate_image_tool(prompt: str, output: str = None) -> str:
    """Generate an AI image from a text description.
    
    Args:
        prompt: Text description of the image to generate
        output: Optional output file path
    
    Returns:
        JSON result with success status and image path
    """
    args = ["node", "src/cli.js", "agent", "generate", json.dumps({"prompt": prompt})]
    result = subprocess.run(args, capture_output=True, text=True)
    return result.stdout

@tool
def create_document_tool(title: str, content: str, image_prompts: list = None) -> str:
    """Create a document with optional AI-generated images.
    
    Args:
        title: Document title
        content: Text content
        image_prompts: Optional list of image descriptions
    
    Returns:
        JSON result with success status and document path
    """
    sections = [{"title": title, "content": content}]
    if image_prompts:
        for i, prompt in enumerate(image_prompts):
            sections.append({"imagePrompt": prompt, "title": f"Image {i+1}"})
    
    request = {
        "action": "create-document",
        "params": {
            "title": title,
            "sections": sections,
            "format": "docx"
        }
    }
    
    result = subprocess.run(
        ["node", "src/cli.js", "pipe"],
        input=json.dumps(request),
        capture_output=True,
        text=True
    )
    return result.stdout

# Use in agent
tools = [generate_image_tool, create_document_tool]
```

---

## Programmatic Use (Node.js)

```javascript
import { agentInterface, parseNaturalLanguage, formatResult } from './src/lib/agent.js';
import { checkConfig } from './src/lib/utils.js';

async function myAgentTask(request) {
  // Load config
  const config = await checkConfig();
  
  // Parse natural language or use structured action
  const { action, params } = parseNaturalLanguage(request);
  // Or: const { action, params } = { action: 'generate', params: { prompt: 'a cat' } };
  
  // Execute action
  const result = await agentInterface(action, params, config);
  
  // Format output
  const output = formatResult(result, 'json'); // or 'text', 'markdown'
  
  return output;
}

// Run
const output = await myAgentTask('generate an image of a sunset');
console.log(output);
```

---

## Environment Variables for Agents

```bash
# Required for image generation (pick one provider)
export OPENAI_API_KEY=sk-...          # DALL-E 3 (recommended)
export GOOGLE_PROJECT_ID=...         # Google Imagen
export STABILITY_API_KEY=...          # Stability AI

# Settings
export IMAGE_PROVIDER=dalle          # Default provider
export OUTPUT_DIR=./generated        # Output directory
export VERBOSE=true                   # Debug output
export QUIET=true                     # Minimal output
export RETURN_JSON=true               # JSON output for parsing
```

---

## Example Agent Workflows

### 1. Generate Images for Documentation

```javascript
// Generate screenshots/diagrams for a README
const images = [
  'architecture diagram',
  'user interface screenshot',
  'data flow chart',
  'example output'
];

const results = [];
for (const prompt of images) {
  const result = await agentInterface('generate', { 
    prompt, 
    output: `./docs/${prompt.replace(/\s+/g, '-')}.png` 
  }, config);
  results.push(result);
}
```

### 2. Create Multi-Image Report

```javascript
// Create a full report with generated images
const sections = [
  { title: 'Executive Summary', content: '...', imagePrompt: 'company headquarters' },
  { title: 'Market Analysis', content: '...', imagePrompt: 'market growth chart' },
  { title: 'Financials', content: '...', imagePrompt: 'revenue graph' },
  { title: 'Projections', content: '...', imagePrompt: 'future forecast' }
];

const result = await agentInterface('create-document', {
  title: 'Annual Report 2024',
  sections,
  format: 'docx'
}, config);

console.log('Report saved to:', result.path);
```

### 3. Batch Process for Content Creation

```javascript
// Generate product images for an e-commerce site
const products = [
  { name: 'Laptop Pro', style: 'clean product shot on white background' },
  { name: 'Wireless Mouse', style: 'modern mouse with shadow' },
  { name: 'USB-C Cable', style: 'cable coiled on desk' }
];

const results = await agentInterface('batch-generate', {
  prompts: products.map(p => `${p.name}, ${p.style}`),
  outputDir: './product-images'
}, config);
```

---

## Error Handling

```javascript
const result = await agentInterface('generate', { prompt: 'test' }, config);

if (!result.success) {
  console.error('Error:', result.error);
  
  if (result.error.includes('API key')) {
    console.log('Check your API key configuration');
  }
  
  if (result.error.includes('rate limit')) {
    console.log('Wait and retry');
  }
} else {
  console.log('Success!', result.path);
}
```

---

## Testing

```bash
# Test image generation
node src/cli.js generate "a test image" -o test.png

# Test document creation
node src/cli.js create-doc "Test" -f docx

# Test agent interface
echo '{"action":"info"}' | node src/cli.js pipe

# Run with verbose output
VERBOSE=true node src/cli.js generate "a red circle"
```

---

For more help, see the main README.md or run `imagen-doc --help`.