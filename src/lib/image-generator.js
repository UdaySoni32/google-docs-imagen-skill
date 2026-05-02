/**
 * Image Generator
 * 
 * Unified image generation interface supporting multiple providers:
 * - Google Imagen (via Vertex AI)
 * - OpenAI DALL-E 3
 * - Stability AI
 * - Replicate (for open source models)
 */

import axios from 'axios';
import FormData from 'form-data';
import { log } from './utils.js';

// Supported providers
const PROVIDERS = {
  imagen: 'google_imagen',
  dalle: 'openai_dalle',
  dalle3: 'openai_dalle',
  'dall-e': 'openai_dalle',
  stability: 'stability_ai',
  stable: 'stability_ai',
  replicate: 'replicate',
  local: 'local',
};

/**
 * Generate an image using the configured provider
 * @param {string} prompt - Text description of the image
 * @param {Object} options - Generation options
 * @param {Object} options.config - Configuration object
 * @param {string} options.provider - Provider to use (imagen|dalle|stability)
 * @param {string} options.size - Image size
 * @param {string} options.aspectRatio - Aspect ratio
 * @param {string} options.model - Specific model to use
 * @returns {Object} - { base64, mimeType, size, provider }
 */
export async function generateImage(prompt, options = {}) {
  const { config, provider, size, aspectRatio, model } = options;
  
  // Determine provider
  const providerName = provider || config?.imageProvider || 'dalle';
  const providerKey = PROVIDERS[providerName.toLowerCase()] || providerName;
  
  log(`Generating with provider: ${providerKey}`, 'verbose');
  
  switch (providerKey) {
    case 'google_imagen':
      return generateWithImagen(prompt, config, { size, aspectRatio, model });
    case 'openai_dalle':
      return generateWithDalle(prompt, config, { size, model });
    case 'stability_ai':
      return generateWithStability(prompt, config, { size, aspectRatio });
    case 'replicate':
      return generateWithReplicate(prompt, config, { model });
    default:
      throw new Error(`Unknown provider: ${provider}. Use: imagen, dalle, or stability`);
  }
}

/**
 * Generate image with Google Imagen via Vertex AI
 */
async function generateWithImagen(prompt, config, options) {
  const { projectId, location, serviceAccountKey } = config.google || {};
  
  if (!projectId) {
    throw new Error('Google Cloud Project ID required. Set google.projectId in config or GOOGLE_PROJECT_ID env var');
  }
  
  // Get access token
  let accessToken;
  
  if (serviceAccountKey) {
    // Use service account key
    accessToken = await getGoogleAccessToken(serviceAccountKey);
  } else {
    // Try default credentials
    try {
      // In a real implementation, you'd use google-auth-library
      // For now, try to get token from gcloud
      const { execSync } = await import('child_process');
      accessToken = execSync('gcloud auth print-access-token', { encoding: 'utf-8' }).trim();
    } catch {
      throw new Error('Service account key or gcloud authentication required for Imagen');
    }
  }
  
  const location_ = location || 'us-central1';
  const model = options.model || 'imagegeneration@006';
  
  // Call Vertex AI API
  const url = `https://${location_}-aiplatform.googleapis.com/v1/projects/${projectId}/locations/${location_}/publishers/google/models/${model}:predict`;
  
  const response = await axios.post(
    url,
    {
      instances: [{ prompt }],
      parameters: {
        sampleCount: 1,
        aspectRatio: options.aspectRatio || '1:1',
        safetySetting: 'block_some',
        personGeneration: 'allow_adult',
      },
    },
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      timeout: 120000,
    }
  );
  
  if (!response.data.predictions?.[0]) {
    throw new Error('No image generated from Imagen API');
  }
  
  const prediction = response.data.predictions[0];
  
  return {
    base64: `data:${prediction.mimeType || 'image/png'};base64,${prediction.bytesBase64Encoded}`,
    mimeType: prediction.mimeType || 'image/png',
    size: prediction.bytesBase64Encoded?.length || 0,
    provider: 'google_imagen',
    model: model,
  };
}

/**
 * Generate image with OpenAI DALL-E
 */
async function generateWithDalle(prompt, config, options) {
  const apiKey = config.openai?.apiKey;
  
  if (!apiKey) {
    throw new Error('OpenAI API key required. Set openai.apiKey in config or OPENAI_API_KEY env var');
  }
  
  // Map size
  const sizeMap = {
    '256': '256x256',
    '512': '512x512',
    '1024': '1024x1024',
    '1792': '1024x1792',
    '896': '1024x896',
  };
  
  const size = sizeMap[options.size || '1024'] || '1024x1024';
  
  const response = await axios.post(
    'https://api.openai.com/v1/images/generations',
    {
      model: 'dall-e-3',
      prompt,
      n: 1,
      size,
      response_format: 'b64_json',
      style: 'natural',
    },
    {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      timeout: 120000,
    }
  );
  
  if (!response.data.data?.[0]) {
    throw new Error('No image generated from DALL-E API');
  }
  
  const imageData = response.data.data[0];
  
  return {
    base64: `data:image/png;base64,${imageData.b64_json}`,
    mimeType: 'image/png',
    size: imageData.b64_json?.length || 0,
    provider: 'openai_dalle',
    model: 'dall-e-3',
    revisedPrompt: imageData.revised_prompt,
  };
}

/**
 * Generate image with Stability AI
 */
async function generateWithStability(prompt, config, options) {
  const apiKey = config.stability?.apiKey;
  
  if (!apiKey) {
    throw new Error('Stability AI API key required. Set stability.apiKey in config or STABILITY_API_KEY env var');
  }
  
  // Map aspect ratios to Stability format
  const aspectMap = {
    '1:1': '1:1',
    '16:9': '16:9',
    '9:16': '9:16',
    '4:3': '4:3',
    '3:4': '3:4',
    '21:9': '21:9',
  };
  
  const aspectRatio = aspectMap[options.aspectRatio] || '1:1';
  
  const formData = new FormData();
  formData.append('prompt', prompt);
  formData.append('aspect_ratio', aspectRatio);
  formData.append('model', options.model || 'stable-diffusion-xl-1024-v1-1');
  
  const response = await axios.post(
    'https://api.stability.ai/v2beta/stable-image/generate/sd3',
    formData,
    {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        ...formData.getHeaders(),
      },
      timeout: 120000,
    }
  );
  
  if (!response.data.image) {
    throw new Error('No image generated from Stability AI');
  }
  
  return {
    base64: `data:image/png;base64,${response.data.image}`,
    mimeType: 'image/png',
    size: response.data.image?.length || 0,
    provider: 'stability_ai',
    model: 'stable-diffusion-xl',
  };
}

/**
 * Generate image with Replicate
 */
async function generateWithReplicate(prompt, config, options) {
  const apiKey = config.replicate?.apiKey;
  
  if (!apiKey) {
    throw new Error('Replicate API key required. Set replicate.apiKey in config or REPLICATE_API_KEY env var');
  }
  
  const model = options.model || 'stability-ai/sdxl:c221b2b8ef527988fb598bf00e9edd3c1c5e1c3f22de77482e4d30f1f2f5a2e6';
  
  // Start prediction
  const startResponse = await axios.post(
    'https://api.replicate.com/v1/predictions',
    {
      version: model,
      input: {
        prompt,
        aspect_ratio: options.aspectRatio || '1:1',
        num_inference_steps: 30,
      },
    },
    {
      headers: {
        Authorization: `Token ${apiKey}`,
        'Content-Type': 'application/json',
      },
      timeout: 60000,
    }
  );
  
  const predictionId = startResponse.data.id;
  
  // Poll for completion
  let prediction;
  while (true) {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    
    const pollResponse = await axios.get(
      `https://api.replicate.com/v1/predictions/${predictionId}`,
      {
        headers: { Authorization: `Token ${apiKey}` },
      }
    );
    
    prediction = pollResponse.data;
    
    if (prediction.status === 'succeeded') {
      break;
    }
    if (prediction.status === 'failed') {
      throw new Error(`Prediction failed: ${prediction.error}`);
    }
  }
  
  const imageUrl = prediction.output?.[0];
  if (!imageUrl) {
    throw new Error('No image output from Replicate');
  }
  
  // Download image
  const imageResponse = await axios.get(imageUrl, { responseType: 'arraybuffer' });
  const base64 = Buffer.from(imageResponse.data).toString('base64');
  
  return {
    base64: `data:image/png;base64,${base64}`,
    mimeType: 'image/png',
    size: base64.length,
    provider: 'replicate',
    model,
  };
}

/**
 * Get Google access token from service account key
 */
async function getGoogleAccessToken(serviceAccountKey) {
  // Parse key if it's JSON content
  let keyData;
  try {
    if (serviceAccountKey.startsWith('{')) {
      keyData = JSON.parse(serviceAccountKey);
    } else {
      const fs = await import('fs');
      keyData = JSON.parse(fs.readFileSync(serviceAccountKey, 'utf-8'));
    }
  } catch {
    throw new Error('Invalid service account key format');
  }
  
  // For a complete implementation, use google-auth-library
  // This is a simplified version
  const now = Math.floor(Date.now() / 1000);
  const expiry = now + 3600;
  
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({
    iss: keyData.client_email,
    sub: keyData.client_email,
    aud: 'https://oauth2.googleapis.com/token',
    scope: 'https://www.googleapis.com/auth/cloud-platform',
    iat: now,
    exp: expiry,
  })).toString('base64url');
  
  // In production, use proper JWT signing with the private key
  // For simplicity, this would need the google-auth-library
  
  throw new Error('Service account authentication requires google-auth-library. Please install: npm install google-auth-library');
}

// Utility to list available providers
export function listProviders() {
  return [
    { id: 'imagen', name: 'Google Imagen', status: 'Requires GCP setup' },
    { id: 'dalle', name: 'OpenAI DALL-E 3', status: 'Requires OpenAI API key' },
    { id: 'stability', name: 'Stability AI', status: 'Requires Stability API key' },
    { id: 'replicate', name: 'Replicate (SDXL)', status: 'Requires Replicate API key' },
  ];
}

export default { generateImage, listProviders };