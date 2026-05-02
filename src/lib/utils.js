/**
 * Utility Functions
 */

import chalk from 'chalk';
import fs from 'fs';
import path from 'path';
import os from 'os';
import dotenv from 'dotenv';

// Load .env file if present
dotenv.config();

// Logging
export function log(...args) {
  if (!process.env.QUIET) {
    const [first, ...rest] = args;
    if (first === 'verbose' && process.env.VERBOSE) {
      console.log(chalk.dim('[VERBOSE]'), ...rest);
    } else if (first === 'warn') {
      console.log(chalk.yellow('⚠'), ...rest);
    } else if (first === 'success') {
      console.log(chalk.green('✓'), ...rest);
    } else if (process.env.VERBOSE) {
      console.log(...args);
    }
  }
}

// Get config path
export function getConfigPath(global = false) {
  if (global) {
    return path.join(os.homedir(), '.config', 'imagen-doc', 'config.json');
  }
  
  // Check multiple locations
  const locations = [
    path.join(process.cwd(), '.imagen-doc.json'),
    path.join(process.cwd(), '.imagen-doc', 'config.json'),
    path.join(os.homedir(), '.config', 'imagen-doc', 'config.json'),
    path.join(os.homedir(), '.imagen-doc-config.json'),
  ];
  
  // Try environment variable
  if (process.env.IMAGEN_DOC_CONFIG) {
    locations.unshift(process.env.IMAGEN_DOC_CONFIG);
  }
  
  for (const loc of locations) {
    if (fs.existsSync(loc)) {
      return loc;
    }
  }
  
  // Default to current directory
  return path.join(process.cwd(), '.imagen-doc.json');
}

// Check and load config
export async function checkConfig(configFile = null) {
  const configPath = configFile || getConfigPath();
  
  // Load config file
  let config = {};
  if (fs.existsSync(configPath)) {
    try {
      config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    } catch (e) {
      console.warn(chalk.yellow(`Warning: Could not parse config file: ${configPath}`));
    }
  }
  
  // Merge with environment variables (take precedence)
  config = {
    ...config,
    // Image provider
    imageProvider: process.env.IMAGE_PROVIDER || config.imageProvider || 'imagen',
    
    // Google Imagen
    google: {
      projectId: process.env.GOOGLE_PROJECT_ID || config.google?.projectId || '',
      location: process.env.GOOGLE_LOCATION || config.google?.location || 'us-central1',
      serviceAccountKey: process.env.GOOGLE_SERVICE_ACCOUNT_KEY || config.google?.serviceAccountKey || '',
    },
    
    // OpenAI
    openai: {
      apiKey: process.env.OPENAI_API_KEY || config.openai?.apiKey || process.env.OPENAI_API_TOKEN || '',
      organization: process.env.OPENAI_ORG_ID || config.openai?.organization || '',
    },
    
    // Stability AI
    stability: {
      apiKey: process.env.STABILITY_API_KEY || config.stability?.apiKey || '',
    },
    
    // Replicate (for alternative models)
    replicate: {
      apiKey: process.env.REPLICATE_API_KEY || config.replicate?.apiKey || '',
    },
    
    // Google Docs
    googleDocs: {
      enabled: process.env.GOOGLE_DOCS_ENABLED || config.googleDocs?.enabled || false,
      clientId: process.env.GOOGLE_DOCS_CLIENT_ID || config.googleDocs?.clientId || '',
      clientSecret: process.env.GOOGLE_DOCS_CLIENT_SECRET || config.googleDocs?.clientSecret || '',
    },
    
    // Defaults
    defaultFormat: config.defaultFormat || 'docx',
    defaultImageWidth: config.defaultImageWidth || 5,
    defaultAspectRatio: config.defaultAspectRatio || '1:1',
    
    // Paths
    outputDir: process.env.OUTPUT_DIR || config.outputDir || process.cwd(),
  };
  
  return config;
}

// Format success message
export function formatSuccess(message) {
  console.log(chalk.green('✓'), message);
}

// Format error message
export function formatError(error) {
  console.error(chalk.red('Error:'), error.message);
  if (process.env.VERBOSE && error.stack) {
    console.error(chalk.dim(error.stack));
  }
}

// Save base64 image to file
export async function saveImageToFile(base64Data, outputPath) {
  // Remove data URL prefix if present
  const base64 = base64Data.replace(/^data:image\/\w+;base64,/, '');
  
  // Decode and save
  const buffer = Buffer.from(base64, 'base64');
  
  // Ensure directory exists
  const dir = path.dirname(outputPath);
  fs.mkdirSync(dir, { recursive: true });
  
  fs.writeFileSync(outputPath, buffer);
  
  return outputPath;
}

// Ensure directory exists
export function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
  return dirPath;
}

// Format file size
export function formatSize(bytes) {
  const units = ['B', 'KB', 'MB', 'GB'];
  let size = bytes;
  let unitIndex = 0;
  
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex++;
  }
  
  return `${size.toFixed(1)} ${units[unitIndex]}`;
}

// Get file extension from mime type
export function getExtensionFromMime(mimeType) {
  const map = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/gif': 'gif',
    'image/webp': 'webp',
    'image/bmp': 'bmp',
  };
  return map[mimeType] || 'png';
}

// Get mime type from extension
export function getMimeFromExtension(ext) {
  const map = {
    'png': 'image/png',
    'jpg': 'image/jpeg',
    'jpeg': 'image/jpeg',
    'gif': 'image/gif',
    'webp': 'image/webp',
    'bmp': 'image/bmp',
  };
  return map[ext.toLowerCase()] || 'image/png';
}

// Validate file exists
export function validateFileExists(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`File not found: ${filePath}`);
  }
  return true;
}

// Spinner helper (returns a simple spinner)
export function createSpinner(text) {
  const frames = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
  let index = 0;
  let interval;
  
  return {
    start: (msg) => {
      const message = msg || text || '';
      process.stdout.write(chalk.cyan(frames[0]) + ' ' + message + '\r');
      interval = setInterval(() => {
        process.stdout.write('\r' + chalk.cyan(frames[index++ % frames.length]) + ' ' + message + '\r');
      }, 100);
    },
    succeed: (msg) => {
      clearInterval(interval);
      process.stdout.write('\r' + chalk.green('✓') + ' ' + (msg || text) + '\n');
    },
    fail: (msg) => {
      clearInterval(interval);
      process.stdout.write('\r' + chalk.red('✗') + ' ' + (msg || text) + '\n');
    },
    warn: (msg) => {
      clearInterval(interval);
      process.stdout.write('\r' + chalk.yellow('⚠') + ' ' + (msg || text) + '\n');
    },
    stop: () => {
      clearInterval(interval);
    }
  };
}

export default {
  log,
  getConfigPath,
  checkConfig,
  formatSuccess,
  formatError,
  saveImageToFile,
  ensureDir,
  formatSize,
  getExtensionFromMime,
  getMimeFromExtension,
  validateFileExists,
  createSpinner,
};