/**
 * Batch Command
 * 
 * Process multiple documents or images in parallel
 */

import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import fs from 'fs';
import path from 'path';
import { checkConfig, formatError, log } from '../lib/utils.js';
import { generateImage as generateImageApi } from '../lib/image-generator.js';
import { createDocument, addImageToDocument } from '../lib/document-creator.js';

export const batchCommand = new Command('batch')
  .name('batch')
  .description('📦 Process multiple images or documents in batch')
  .argument('<type>', 'Type: images|documents')
  .argument('<input>', 'Input file with JSON array or glob pattern')
  .option('-o, --output <dir>', 'Output directory')
  .option('-c, --cfg <file>', 'Config file with API keys')
  .option('-p, --parallel <num>', 'Parallel operations', '3')
  .option('-f, --format <format>', 'Output format for documents', 'docx')
  .option('--template <name>', 'Document template to use')
  .action(async (type, input, options) => {
    const spinner = ora(chalk.cyan(`Processing batch ${type}...`)).start();
    
    try {
      const config = await checkConfig(options.cfg);
      
      // Ensure output directory
      if (options.output) {
        fs.mkdirSync(options.output, { recursive: true });
      }
      
      // Parse input
      let items = [];
      
      if (fs.existsSync(input)) {
        const content = fs.readFileSync(input, 'utf-8');
        try {
          items = JSON.parse(content);
          if (!Array.isArray(items)) items = [items];
        } catch {
          log('Input file is not JSON, treating as text list', 'warn');
          items = content.split('\n').filter(Boolean).map(line => ({ prompt: line.trim() }));
        }
      } else {
        // Treat as glob pattern or comma-separated list
        if (input.includes(',')) {
          items = input.split(',').map(s => ({ prompt: s.trim() }));
        } else {
          spinner.fail(chalk.red(`Input not found: ${input}`));
          process.exit(1);
        }
      }
      
      if (items.length === 0) {
        spinner.fail(chalk.red('No items to process'));
        process.exit(1);
      }
      
      spinner.text = chalk.cyan(`Processing ${items.length} items...`);
      
      const results = [];
      const parallel = Math.min(parseInt(options.parallel), 5);
      
      // Process in batches
      for (let i = 0; i < items.length; i += parallel) {
        const batch = items.slice(i, i + parallel);
        const batchResults = await Promise.all(
          batch.map(async (item, index) => {
            const globalIndex = i + index;
            
            try {
              if (type === 'images') {
                const prompt = item.prompt || item.text || item.description || '';
                const imageResult = await generateImageApi(prompt, { config });
                
                let outputPath = item.output || item.path || `image-${globalIndex + 1}.png`;
                if (options.output) {
                  outputPath = path.join(options.output, path.basename(outputPath));
                }
                
                // Save image
                const base64Data = imageResult.base64.replace(/^data:image\/\w+;base64,/, '');
                fs.writeFileSync(outputPath, Buffer.from(base64Data, 'base64'));
                
                return { success: true, index: globalIndex, path: outputPath, prompt };
              }
              
              if (type === 'documents') {
                const title = item.title || `Document ${globalIndex + 1}`;
                const sections = item.sections || [{ title, content: item.content || '' }];
                
                let outputPath = item.output || `${title}.${options.format}`;
                if (options.output) {
                  outputPath = path.join(options.output, path.basename(outputPath));
                }
                
                // Generate images for sections if requested
                for (const section of sections) {
                  if (section.image && !section.base64) {
                    try {
                      const imageResult = await generateImageApi(section.image, { config });
                      section.base64 = imageResult.base64;
                      section.mimeType = imageResult.mimeType;
                    } catch (e) {
                      log(`Could not generate image: ${section.image}`, 'warn');
                    }
                  }
                }
                
                const result = await createDocument(sections, {
                  title,
                  format: options.format,
                  outputPath,
                  template: options.template
                });
                
                return { success: true, index: globalIndex, path: result.path, title };
              }
            } catch (error) {
              return { success: false, index: globalIndex, error: error.message };
            }
          })
        );
        
        results.push(...batchResults);
        
        spinner.text = chalk.cyan(`Processed ${Math.min(i + parallel, items.length)}/${items.length}...`);
      }
      
      // Summary
      const successCount = results.filter(r => r.success).length;
      const failCount = results.filter(r => !r.success).length;
      
      if (failCount > 0) {
        spinner.warn(chalk.yellow(`Completed: ${successCount} succeeded, ${failCount} failed`));
      } else {
        spinner.succeed(chalk.green(`✓ All ${successCount} items processed successfully`));
      }
      
      // Output results
      if (process.env.VERBOSE || process.env.RETURN_JSON) {
        console.log(JSON.stringify({
          success: successCount === items.length,
          total: items.length,
          succeeded: successCount,
          failed: failCount,
          results
        }, null, 2));
      }
      
    } catch (error) {
      spinner.fail(chalk.red('Batch processing failed'));
      formatError(error);
      process.exit(1);
    }
  });

batchCommand
  .usage('<type> <input>')
  .example([
    ['batch images prompts.json', 'Generate multiple images from JSON'],
    ['batch images "cat,dog,bird"', 'Generate 3 images from comma list'],
    ['batch documents docs.json -o ./output', 'Create multiple docs from JSON'],
    ['batch images image-prompts.json -p 5', 'Generate with 5 parallel'],
  ]);