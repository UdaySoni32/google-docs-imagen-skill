/**
 * Agent Interface
 * 
 * Provides a clean interface for AI coding agents to interact with the CLI.
 * Supports:
 * - Claude Code
 * - Cursor
 * - Aug Code
 * - Any CLI-using agent
 * 
 * Input/Output is JSON for easy parsing by AI systems.
 */

/**
 * Main agent interface function
 * @param {string} action - Action to perform
 * @param {Object} params - Parameters for the action
 * @param {Object} config - Configuration
 * @returns {Object} - Result object
 */
export async function agentInterface(action, params = {}, config = {}) {
  const { generateImage } = await import('./image-generator.js');
  const { createDocument, addImageToDocument } = await import('./document-creator.js');
  
  const results = {
    success: false,
    action,
    timestamp: new Date().toISOString(),
  };
  
  try {
    switch (action) {
      case 'generate':
        // Generate an image
        // params: { prompt, provider?, size?, aspectRatio? }
        if (!params.prompt) {
          throw new Error('prompt is required for generate action');
        }
        
        const imageResult = await generateImage(params.prompt, {
          config,
          provider: params.provider,
          size: params.size,
          aspectRatio: params.aspectRatio,
          model: params.model,
        });
        
        results.success = true;
        results.base64 = imageResult.base64;
        results.mimeType = imageResult.mimeType;
        results.size = imageResult.size;
        results.provider = imageResult.provider;
        
        // Optionally save to file
        if (params.output) {
          const { saveImageToFile } = await import('./utils.js');
          await saveImageToFile(imageResult.base64, params.output);
          results.path = params.output;
        }
        break;
        
      case 'create-document':
        // Create a document with optional images
        // params: { title, sections, format?, output? }
        if (!params.title && !params.sections) {
          throw new Error('title or sections required for create-document action');
        }
        
        const sections = params.sections || [{ title: params.title, content: params.content }];
        
        // Generate images for sections if prompts provided
        for (const section of sections) {
          if (section.imagePrompt && !section.base64) {
            try {
              const img = await generateImage(section.imagePrompt, { config });
              section.base64 = img.base64;
              section.mimeType = img.mimeType;
            } catch (e) {
              results.warnings = results.warnings || [];
              results.warnings.push(`Could not generate image for "${section.title}": ${e.message}`);
            }
          }
        }
        
        const docResult = await createDocument(sections, {
          title: params.title,
          format: params.format || config.defaultFormat || 'docx',
          outputPath: params.output,
          template: params.template,
        });
        
        results.success = true;
        results.path = docResult.path;
        results.url = docResult.url;
        results.sections = sections.length;
        results.images = sections.filter(s => s.base64).length;
        break;
        
      case 'add-image':
        // Generate and add image to existing document
        // params: { document, prompt, position?, width?, caption?, format? }
        if (!params.document || !params.prompt) {
          throw new Error('document and prompt are required for add-image action');
        }
        
        const newImage = await generateImage(params.prompt, { config });
        const addResult = await addImageToDocument(params.document, newImage, {
          format: params.format,
          position: params.position,
          width: params.width,
          caption: params.caption,
          align: params.align,
        });
        
        results.success = true;
        results.path = addResult.path;
        break;
        
      case 'batch-generate':
        // Generate multiple images
        // params: { prompts: string[], outputDir?, provider? }
        if (!params.prompts || !Array.isArray(params.prompts)) {
          throw new Error('prompts array is required for batch-generate action');
        }
        
        const batchResults = [];
        for (let i = 0; i < params.prompts.length; i++) {
          const prompt = params.prompts[i];
          try {
            const img = await generateImage(prompt, { config });
            const output = params.outputDir 
              ? `${params.outputDir}/image-${i + 1}.png`
              : `image-${i + 1}.png`;
            
            const { saveImageToFile } = await import('./utils.js');
            await saveImageToFile(img.base64, output);
            
            batchResults.push({ success: true, prompt, path: output });
          } catch (e) {
            batchResults.push({ success: false, prompt, error: e.message });
          }
        }
        
        results.success = batchResults.every(r => r.success);
        results.results = batchResults;
        results.succeeded = batchResults.filter(r => r.success).length;
        results.failed = batchResults.filter(r => !r.success).length;
        break;
        
      case 'batch-create':
        // Create multiple documents
        // params: { documents: [{ title, sections?, content?, format? }] }
        if (!params.documents || !Array.isArray(params.documents)) {
          throw new Error('documents array is required for batch-create action');
        }
        
        const docResults = [];
        for (const doc of params.documents) {
          try {
            const sections = doc.sections || [{ title: doc.title, content: doc.content }];
            
            // Generate images
            for (const section of sections) {
              if (section.imagePrompt && !section.base64) {
                try {
                  const img = await generateImage(section.imagePrompt, { config });
                  section.base64 = img.base64;
                } catch (e) {
                  // Skip failed images
                }
              }
            }
            
            const result = await createDocument(sections, {
              title: doc.title,
              format: doc.format || 'docx',
              outputPath: doc.output,
            });
            
            docResults.push({ success: true, title: doc.title, path: result.path });
          } catch (e) {
            docResults.push({ success: false, title: doc.title, error: e.message });
          }
        }
        
        results.success = docResults.every(r => r.success);
        results.results = docResults;
        results.succeeded = docResults.filter(r => r.success).length;
        results.failed = docResults.filter(r => !r.success).length;
        break;
        
      case 'info':
        // Return information about available actions and config
        results.success = true;
        results.actions = [
          'generate - Generate an image from text',
          'create-document - Create a document with images',
          'add-image - Add image to existing document',
          'batch-generate - Generate multiple images',
          'batch-create - Create multiple documents',
          'info - Get this information',
        ];
        results.providers = [
          { id: 'imagen', name: 'Google Imagen', config: 'google.projectId' },
          { id: 'dalle', name: 'OpenAI DALL-E 3', config: 'openai.apiKey' },
          { id: 'stability', name: 'Stability AI', config: 'stability.apiKey' },
          { id: 'replicate', name: 'Replicate', config: 'replicate.apiKey' },
        ];
        results.configured = {
          provider: config.imageProvider || 'not set',
          hasGoogle: !!(config.google?.projectId),
          hasOpenAI: !!(config.openai?.apiKey),
          hasStability: !!(config.stability?.apiKey),
        };
        break;
        
      default:
        throw new Error(`Unknown action: ${action}. Use one of: generate, create-document, add-image, batch-generate, batch-create, info`);
    }
    
  } catch (error) {
    results.success = false;
    results.error = error.message;
    results.stack = process.env.VERBOSE ? error.stack : undefined;
  }
  
  return results;
}

/**
 * Parse natural language request into structured action
 * @param {string} request - Natural language request
 * @returns {Object} - { action, params }
 */
export function parseNaturalLanguage(request) {
  const lower = request.toLowerCase();
  
  // Generate image patterns
  if (lower.match(/generate|create|make|produce/i) && 
      (lower.match(/image|picture|photo|photo/i) || lower.includes(' of '))) {
    const promptMatch = request.match(/(?:of|an?)\s+["']?([^"'\n]+?)["']?\s*$/i) ||
                        request.match(/:\s*["']?([^"'\n]+)["']?$/);
    
    return {
      action: 'generate',
      params: { prompt: promptMatch?.[1] || request.replace(/generate|create|make|produce|image|picture|photo/gi, '').trim() }
    };
  }
  
  // Create document patterns
  if (lower.includes('create') && (lower.includes('doc') || lower.includes('document'))) {
    const titleMatch = request.match(/(?:doc(?:ument)?|file)?\s*(?:called|named|titled)?\s*["']?([^"'\n]+)["']?/i);
    const withImages = lower.includes('image') || lower.includes('picture');
    
    return {
      action: 'create-document',
      params: {
        title: titleMatch?.[1] || 'Untitled',
        sections: [{ title: titleMatch?.[1] || 'Untitled' }],
      }
    };
  }
  
  // Add image to document
  if (lower.includes('add') && lower.includes('image') && lower.match(/doc|document/)) {
    const docMatch = request.match(/(?:to|in)\s+(?:doc(?:ument)?\s+)?["']?([^\s"']+)["']?/i);
    const promptMatch = request.match(/(?:image|picture|photo)\s+(?:of|showing?)?\s*["']?([^"'\n]+)["']?/i);
    
    return {
      action: 'add-image',
      params: {
        document: docMatch?.[1],
        prompt: promptMatch?.[1] || 'an image',
      }
    };
  }
  
  // Default to generate
  return {
    action: 'generate',
    params: { prompt: request }
  };
}

/**
 * Format result for AI agent consumption
 * @param {Object} result - Result object
 * @param {string} format - Output format (json|text|markdown)
 * @returns {string} - Formatted output
 */
export function formatResult(result, format = 'json') {
  if (format === 'text') {
    if (result.success) {
      let output = `Success: ${result.action} completed\n`;
      if (result.path) output += `Path: ${result.path}\n`;
      if (result.base64) output += `Image: (${result.size} bytes base64)\n`;
      return output;
    } else {
      return `Error: ${result.error}`;
    }
  }
  
  if (format === 'markdown') {
    if (result.success) {
      let md = `## ✅ ${result.action} - Success\n\n`;
      if (result.path) md += `- **Path**: \`${result.path}\`\n`;
      if (result.url) md += `- **URL**: ${result.url}\n`;
      if (result.base64) md += `- **Image**: ${result.size} bytes\n`;
      if (result.sections) md += `- **Sections**: ${result.sections}\n`;
      if (result.images) md += `- **Images**: ${result.images}\n`;
      return md;
    } else {
      return `## ❌ Error\n\n${result.error}`;
    }
  }
  
  // Default JSON
  return JSON.stringify(result, null, 2);
}

export default { agentInterface, parseNaturalLanguage, formatResult };