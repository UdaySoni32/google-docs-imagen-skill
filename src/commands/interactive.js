/**
 * Interactive Command
 * 
 * Interactive menu for manual use
 */

import { Command } from 'commander';
import chalk from 'chalk';
import inquirer from 'inquirer';
import path from 'path';
import { checkConfig, formatError, log } from '../lib/utils.js';
import { generateImage as generateImageApi } from '../lib/image-generator.js';
import { createDocument } from '../lib/document-creator.js';

export const interactiveCommand = new Command('interactive')
  .name('interactive')
  .alias('i')
  .description('🎮 Start interactive mode')
  .option('--menu', 'Use menu interface')
  .action(async (options) => {
    console.log(chalk.cyan(`
╔═══════════════════════════════════════════════════════╗
║                                                       ║
║   🎨  Imagen-Doc Interactive Mode                    ║
║                                                       ║
╚═══════════════════════════════════════════════════════╝
    `));
    
    try {
      const config = await checkConfig();
      let running = true;
      
      while (running) {
        const { action } = await inquirer.prompt([
          {
            type: 'list',
            name: 'action',
            message: 'What would you like to do?',
            choices: [
              { name: '🎨 Generate an image', value: 'generate' },
              { name: '📄 Create a document', value: 'create-doc' },
              { name: '🖼️ Add image to document', value: 'add-image' },
              { name: '📦 Batch process', value: 'batch' },
              { name: '⚙️ View configuration', value: 'config' },
              { name: '❌ Exit', value: 'exit' }
            ]
          }
        ]);
        
        switch (action) {
          case 'generate':
            await interactiveGenerate(config);
            break;
          case 'create-doc':
            await interactiveCreateDoc(config);
            break;
          case 'add-image':
            await interactiveAddImage(config);
            break;
          case 'batch':
            await interactiveBatch(config);
            break;
          case 'config':
            const configData = await checkConfig();
            console.log(chalk.bold('\n📋 Current Configuration:\n'));
            console.log(JSON.stringify(configData, null, 2));
            break;
          case 'exit':
          default:
            running = false;
            console.log(chalk.cyan('\n👋 Goodbye!\n'));
            break;
        }
      }
      
    } catch (error) {
      formatError(error);
      process.exit(1);
    }
  });

async function interactiveGenerate(config) {
  const { prompt, count, size, aspectRatio } = await inquirer.prompt([
    {
      type: 'input',
      name: 'prompt',
      message: 'Enter image description:',
      validate: (input) => input.length > 0 || 'Prompt is required'
    },
    {
      type: 'number',
      name: 'count',
      message: 'How many images?',
      default: 1
    },
    {
      type: 'list',
      name: 'size',
      message: 'Image size:',
      choices: ['256', '512', '1024'],
      default: '1024'
    },
    {
      type: 'list',
      name: 'aspectRatio',
      message: 'Aspect ratio:',
      choices: ['1:1', '16:9', '9:16', '4:3', '3:4'],
      default: '1:1'
    }
  ]);
  
  console.log(chalk.cyan('\nGenerating image(s)...\n'));
  
  for (let i = 0; i < count; i++) {
    try {
      const result = await generateImageApi(prompt, {
        config,
        size,
        aspectRatio
      });
      
      const outputPath = count > 1 
        ? `generated-image-${i + 1}.png`
        : 'generated-image.png';
      
      const base64Data = result.base64.replace(/^data:image\/\w+;base64,/, '');
      const fs = await import('fs');
      fs.writeFileSync(outputPath, Buffer.from(base64Data, 'base64'));
      
      console.log(chalk.green(`✓ Saved: ${outputPath}`));
    } catch (error) {
      console.log(chalk.red(`✗ Failed: ${error.message}`));
    }
  }
}

async function interactiveCreateDoc(config) {
  const { title, format, withImages, imageCount } = await inquirer.prompt([
    {
      type: 'input',
      name: 'title',
      message: 'Document title:',
      default: 'My Document'
    },
    {
      type: 'list',
      name: 'format',
      message: 'Document format:',
      choices: ['docx', 'md', 'html'],
      default: 'docx'
    },
    {
      type: 'confirm',
      name: 'withImages',
      message: 'Add AI-generated images?',
      default: true
    }
  ]);
  
  const sections = [{ title, content: '' }];
  
  if (withImages) {
    const { imageCount } = await inquirer.prompt([
      {
        type: 'number',
        name: 'imageCount',
        message: 'How many images to generate?',
        default: 1
      }
    ]);
    
    for (let i = 0; i < imageCount; i++) {
      const { prompt } = await inquirer.prompt([
        {
          type: 'input',
          name: 'prompt',
          message: `Image ${i + 1} description:`,
          default: 'Abstract pattern'
        }
      ]);
      
      sections.push({
        type: 'image',
        prompt,
        title: `Image ${i + 1}`
      });
    }
  }
  
  // Generate images
  for (const section of sections) {
    if (section.type === 'image' && section.prompt) {
      console.log(chalk.cyan(`\nGenerating: "${section.prompt}"`));
      try {
        const result = await generateImageApi(section.prompt, { config });
        section.base64 = result.base64;
        section.mimeType = result.mimeType;
      } catch (error) {
        console.log(chalk.yellow(`Warning: Could not generate - ${error.message}`));
      }
    }
  }
  
  console.log(chalk.cyan('\nCreating document...\n'));
  
  try {
    const outputPath = `${title.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase()}.${format === 'md' ? 'md' : format === 'html' ? 'html' : 'docx'}`;
    const docResult = await createDocument(sections, {
      title,
      format,
      outputPath
    });
    
    console.log(chalk.green(`✓ Document created: ${docResult.path}`));
  } catch (error) {
    console.log(chalk.red(`✗ Failed: ${error.message}`));
  }
}

async function interactiveAddImage(config) {
  const { document, prompt, position, size } = await inquirer.prompt([
    {
      type: 'input',
      name: 'document',
      message: 'Document path:',
      validate: (input) => input.length > 0
    },
    {
      type: 'input',
      name: 'prompt',
      message: 'Image description:',
      default: 'Abstract pattern'
    },
    {
      type: 'list',
      name: 'position',
      message: 'Image position:',
      choices: ['start', 'end', 'page'],
      default: 'end'
    },
    {
      type: 'number',
      name: 'size',
      message: 'Image width (inches):',
      default: 5
    }
  ]);
  
  console.log(chalk.cyan('\nGenerating and adding image...\n'));
  
  try {
    const imageResult = await generateImageApi(prompt, { config });
    const { addImageToDocument } = await import('../lib/document-creator.js');
    const result = await addImageToDocument(document, imageResult, {
      position,
      width: size
    });
    
    console.log(chalk.green(`✓ Image added: ${result.path}`));
  } catch (error) {
    console.log(chalk.red(`✗ Failed: ${error.message}`));
  }
}

async function interactiveBatch(config) {
  const { input, type } = await inquirer.prompt([
    {
      type: 'list',
      name: 'type',
      message: 'Batch type:',
      choices: ['images', 'documents']
    },
    {
      type: 'input',
      name: 'input',
      message: 'Input (comma-separated prompts or JSON file):',
      validate: (input) => input.length > 0
    }
  ]);
  
  // Delegate to batch command
  const { batchCommand } = await import('./batch.js');
  const originalArgv = process.argv;
  process.argv = ['node', 'imagen-doc', 'batch', type, input];
  
  try {
    await batchCommand.parseAsync(['node', 'imagen-doc', 'batch', type, input]);
  } catch (error) {
    console.log(chalk.red(`Batch failed: ${error.message}`));
  }
  
  process.argv = originalArgv;
}

interactiveCommand
  .usage('[options]')
  .example([
    ['interactive', 'Start interactive mode'],
    ['i', 'Start interactive mode (short alias)'],
  ]);