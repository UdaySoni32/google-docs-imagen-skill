/**
 * Generate Image Command
 * 
 * Generates an image using AI and saves it to a file
 */

import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { checkConfig, saveImageToFile, log, formatSuccess, formatError } from '../lib/utils.js';
import { generateImage as generateImageApi } from '../lib/image-generator.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const generateImageCommand = new Command('generate')
  .name('generate')
  .description('🎨 Generate an image using AI')
  .argument('[prompt]', 'Image description/prompt', '')
  .option('-o, --output <path>', 'Output file path', 'generated-image.png')
  .option('-p, --provider <name>', 'Image provider (imagen|dalle|stable)', 'imagen')
  .option('-s, --size <size>', 'Image size (256, 512, 1024)', '1024')
  .option('-r, --aspect-ratio <ratio>', 'Aspect ratio (1:1, 16:9, 9:16, etc.)', '1:1')
  .option('-n, --count <number>', 'Number of images to generate', '1')
  .option('-c, --cfg <file>', 'Config file with API keys')
  .option('--no-save', 'Do not save to file, return base64')
  .action(async (prompt, options) => {
    const spinner = ora(chalk.cyan('Generating image...')).start();
    
    try {
      // Get config
      const config = await checkConfig(options.cfg);
      
      // Validate prompt
      if (!prompt) {
        spinner.fail(chalk.red('Prompt is required. Use: imagen-doc generate "your prompt"'));
        process.exit(1);
      }
      
      log('Generating image with prompt:', chalk.dim(`"${prompt}"`), 'verbose');
      
      // Generate image(s)
      const count = parseInt(options.count) || 1;
      const results = [];
      
      for (let i = 0; i < count; i++) {
        const result = await generateImageApi(prompt, {
          provider: options.provider,
          size: options.size,
          aspectRatio: options.aspectRatio,
          config
        });
        
        results.push(result);
        
        if (!options.save) {
          log(`Image ${i + 1} generated (${result.base64.length} chars base64)`, 'verbose');
        }
      }
      
      // Save images
      if (!options.noSave) {
        for (let i = 0; i < results.length; i++) {
          const result = results[i];
          const outputPath = count > 1 
            ? options.output.replace(/(\.[^.]+)$/, `-${i + 1}$1`)
            : options.output;
          
          await saveImageToFile(result.base64, outputPath);
          spinner.succeed(chalk.green(`✓ Image saved to ${outputPath}`));
        }
      } else {
        // Output base64
        if (results.length === 1) {
          console.log(JSON.stringify({
            success: true,
            base64: results[0].base64,
            mimeType: results[0].mimeType,
            size: results[0].size
          }));
        } else {
          console.log(JSON.stringify({
            success: true,
            images: results.map((r, i) => ({
              index: i,
              base64: r.base64,
              mimeType: r.mimeType,
              size: r.size
            }))
          }));
        }
        spinner.stop();
      }
      
      // Return data for piping
      if (process.env.RETURN_JSON) {
        console.log(JSON.stringify({
          success: true,
          path: options.noSave ? null : options.output,
          base64: results[0]?.base64,
          count: results.length
        }));
      }
      
    } catch (error) {
      spinner.fail(chalk.red('Failed to generate image'));
      formatError(error);
      process.exit(1);
    }
  });

// Alternative syntax for agents
generateImageCommand
  .usage('[options] <prompt>')
  .example([
    ['generate "a cute cat"', 'Generate a cat image'],
    ['generate -o my-image.png "sunset over mountains"', 'Save to specific file'],
    ['generate -p dalle -s 1024 "a robot"', 'Use DALL-E with 1024px size'],
  ]);