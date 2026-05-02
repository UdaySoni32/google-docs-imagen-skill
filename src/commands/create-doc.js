/**
 * Create Document Command
 * 
 * Creates a document (Word, Google Doc, Markdown, PDF) with optional AI-generated images
 */

import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { checkConfig, log, formatError, ensureDir } from '../lib/utils.js';
import { generateImage as generateImageApi } from '../lib/image-generator.js';
import { createDocument } from '../lib/document-creator.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const createDocCommand = new Command('create-doc')
  .name('create-doc')
  .alias('create')
  .description('📄 Create a document with optional AI-generated images')
  .argument('[title]', 'Document title', 'Untitled Document')
  .option('-f, --format <format>', 'Document format (docx|google-doc|md|html|pdf)', 'docx')
  .option('-o, --output <path>', 'Output file path')
  .option('-i, --images <prompts>', 'Comma-separated image prompts to include')
  .option('-c, --cfg <file>', 'Config file with API keys')
  .option('-t, --template <name>', 'Template to use (report|article|blog|presentation)')
  .option('--sections <json>', 'JSON string with sections [{title, content, image}]')
  .option('--no-images', 'Skip image generation')
  .option('--image-positions <positions>', 'Where to place images (top|bottom|inline)', 'top')
  .action(async (title, options) => {
    const spinner = ora(chalk.cyan('Creating document...')).start();
    
    try {
      // Get config
      const config = await checkConfig(options.cfg);
      
      log('Creating document:', chalk.bold(title), 'verbose');
      log('Format:', options.format, 'verbose');
      
      // Parse sections
      let sections = [];
      
      if (options.sections) {
        try {
          sections = JSON.parse(options.sections);
        } catch (e) {
          spinner.fail(chalk.red('Invalid JSON in --sections'));
          process.exit(1);
        }
      } else {
        // Default single section
        sections = [{ title, content: '' }];
      }
      
      // Generate images if requested
      if (!options.noImages && options.images) {
        spinner.text = chalk.cyan('Generating images...');
        
        const imagePrompts = options.images.split(',').map(s => s.trim());
        
        for (const prompt of imagePrompts) {
          log('Generating image:', chalk.dim(`"${prompt}"`), 'verbose');
          
          try {
            const imageResult = await generateImageApi(prompt, { config });
            
            // Add image section
            sections.push({
              type: 'image',
              prompt: prompt,
              base64: imageResult.base64,
              mimeType: imageResult.mimeType
            });
          } catch (error) {
            log(`Warning: Could not generate image "${prompt}": ${error.message}`, 'warn');
          }
        }
      }
      
      // Generate images from section prompts
      if (!options.noImages) {
        for (let i = 0; i < sections.length; i++) {
          const section = sections[i];
          if (section.image && !section.base64) {
            try {
              spinner.text = chalk.cyan(`Generating image for section ${i + 1}...`);
              const imageResult = await generateImageApi(section.image, { config });
              section.base64 = imageResult.base64;
              section.mimeType = imageResult.mimeType;
            } catch (error) {
              log(`Warning: Could not generate image "${section.image}": ${error.message}`, 'warn');
            }
          }
        }
      }
      
      // Create document
      spinner.text = chalk.cyan('Building document...');
      
      const outputPath = options.output || 
        `${title.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase()}.${getExtension(options.format)}`;
      
      const result = await createDocument(sections, {
        title,
        format: options.format,
        outputPath,
        template: options.template,
        imagePosition: options.imagePositions
      });
      
      spinner.succeed(chalk.green(`✓ Document created: ${result.path}`));
      
      // Print result
      if (process.env.VERBOSE) {
        console.log(chalk.dim('\nDocument details:'));
        console.log(chalk.dim(`  Path: ${result.path}`));
        console.log(chalk.dim(`  Format: ${options.format}`));
        console.log(chalk.dim(`  Sections: ${sections.length}`));
        console.log(chalk.dim(`  Images: ${sections.filter(s => s.base64).length}`));
      }
      
      // Return path for chaining
      if (process.env.RETURN_JSON) {
        console.log(JSON.stringify({
          success: true,
          path: result.path,
          url: result.url || null,
          title,
          sections: sections.length
        }));
      }
      
    } catch (error) {
      spinner.fail(chalk.red('Failed to create document'));
      formatError(error);
      process.exit(1);
    }
  });

function getExtension(format) {
  const extensions = {
    'docx': 'docx',
    'google-doc': 'docx',
    'md': 'md',
    'markdown': 'md',
    'html': 'html',
    'pdf': 'pdf'
  };
  return extensions[format] || 'docx';
}

createDocCommand
  .usage('[options] [title]')
  .example([
    ['create-doc "My Report"', 'Create a basic Word document'],
    ['create-doc -f md "Blog Post"', 'Create a Markdown document'],
    ['create-doc -i "sunset,cat" "Travel Blog"', 'Create with 2 generated images'],
    ['create-doc --sections \'[{"title":"Intro","content":"..."}]\'', 'Create with JSON sections'],
  ]);