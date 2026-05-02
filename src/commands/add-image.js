/**
 * Add Image to Document Command
 * 
 * Generates an image and adds it to an existing document
 */

import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import fs from 'fs';
import { checkConfig, formatError } from '../lib/utils.js';
import { generateImage as generateImageApi } from '../lib/image-generator.js';
import { addImageToDocument } from '../lib/document-creator.js';

export const addImageCommand = new Command('add-image')
  .name('add-image')
  .alias('addimg')
  .description('🖼️ Generate an image and add it to a document')
  .argument('<document>', 'Path to document or document ID')
  .argument('[prompt]', 'Image description', 'Abstract pattern')
  .option('-f, --format <format>', 'Document type (docx|google-doc)', 'docx')
  .option('-p, --position <position>', 'Image position (start|end|page)', 'end')
  .option('-i, --index <number>', 'Insert at specific paragraph index', '-1')
  .option('-s, --size <width>', 'Image width in inches', '5')
  .option('-c, --cfg <file>', 'Config file with API keys')
  .option('--caption <text>', 'Add caption below image')
  .option('--align <align>', 'Image alignment (left|center|right)', 'center')
  .action(async (document, prompt, options) => {
    const spinner = ora(chalk.cyan('Processing...')).start();
    
    try {
      const config = await checkConfig(options.cfg);
      
      // Validate document exists
      if (!fs.existsSync(document) && !document.includes('docs.google.com')) {
        spinner.fail(chalk.red(`Document not found: ${document}`));
        process.exit(1);
      }
      
      log('Generating image:', chalk.dim(`"${prompt}"`), 'verbose');
      
      // Generate image
      const imageResult = await generateImageApi(prompt, { config });
      
      spinner.text = chalk.cyan('Adding image to document...');
      
      // Add image to document
      const result = await addImageToDocument(document, imageResult, {
        format: options.format,
        position: options.position,
        index: parseInt(options.index),
        width: parseFloat(options.size),
        caption: options.caption,
        align: options.align
      });
      
      spinner.succeed(chalk.green(`✓ Image added to ${result.path}`));
      
      if (process.env.VERBOSE) {
        console.log(chalk.dim(`\n  Document: ${result.path}`));
        console.log(chalk.dim(`  Position: ${options.position}`));
        console.log(chalk.dim(`  Width: ${options.size} inches`));
      }
      
      if (process.env.RETURN_JSON) {
        console.log(JSON.stringify({
          success: true,
          path: result.path,
          imageAdded: true
        }));
      }
      
    } catch (error) {
      spinner.fail(chalk.red('Failed to add image'));
      formatError(error);
      process.exit(1);
    }
  });

addImageCommand
  .usage('<document> [prompt]')
  .example([
    ['add-image report.docx "growth chart"', 'Add image to Word doc'],
    ['add-image output.pdf "company logo"', 'Add image to PDF'],
    ['add-image doc.docx "chart" --caption "Q4 Results"', 'Add with caption'],
  ]);