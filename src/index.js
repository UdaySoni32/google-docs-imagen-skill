/**
 * Imagen-Doc CLI - Entry Point
 * 
 * Re-exports the CLI for use as a module
 */

export * from './cli.js';
export { checkConfig } from './lib/utils.js';
export { generateImage } from './lib/image-generator.js';
export { createDocument, addImageToDocument } from './lib/document-creator.js';
export { agentInterface, parseNaturalLanguage, formatResult } from './lib/agent.js';

// Version
export const version = '1.0.0';