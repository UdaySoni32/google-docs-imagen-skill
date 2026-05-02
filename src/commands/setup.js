/**
 * Setup Command
 * 
 * Interactive setup wizard for configuring API keys
 */

import { Command } from 'commander';
import chalk from 'chalk';
import inquirer from 'inquirer';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { checkConfig, log, getConfigPath, formatSuccess } from '../lib/utils.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const setupCommand = new Command('setup')
  .name('setup')
  .description('⚙️ Interactive setup wizard for configuration')
  .option('--interactive', 'Use interactive prompts', true)
  .option('--check', 'Check current configuration')
  .action(async (options) => {
    console.log(chalk.cyan('\n═══════════════════════════════════════════'));
    console.log(chalk.cyan('   Imagen-Doc CLI Setup Wizard'));
    console.log(chalk.cyan('═══════════════════════════════════════════\n'));
    
    try {
      // Check existing config
      const existingConfig = await checkConfig();
      
      if (options.check) {
        console.log(chalk.bold('\nCurrent Configuration:\n'));
        
        const fields = [
          { key: 'imageProvider', label: 'Image Provider' },
          { key: 'google.projectId', label: 'GCP Project ID' },
          { key: 'google.location', label: 'GCP Location' },
          { key: 'openai.apiKey', label: 'OpenAI API Key' },
          { key: 'stability.apiKey', label: 'Stability AI Key' },
          { key: 'googleDocs.enabled', label: 'Google Docs Enabled' },
          { key: 'defaultFormat', label: 'Default Document Format' },
          { key: 'defaultImageWidth', label: 'Default Image Width' },
        ];
        
        for (const field of fields) {
          const value = getNestedValue(existingConfig, field.key);
          const status = value ? chalk.green('✓') : chalk.red('✗');
          console.log(`  ${status} ${field.label}: ${value || chalk.dim('(not set)')}`);
        }
        
        console.log();
        return;
      }
      
      // Interactive setup
      const questions = [];
      
      questions.push({
        type: 'list',
        name: 'imageProvider',
        message: 'Which image generation provider do you want to use?',
        choices: [
          { name: 'Google Imagen (via Vertex AI)', value: 'imagen' },
          { name: 'OpenAI DALL-E 3', value: 'dalle' },
          { name: 'Stability AI', value: 'stability' },
          { name: 'Multiple providers (ask each time)', value: 'ask' }
        ],
        default: existingConfig.imageProvider || 'ask'
      });
      
      questions.push({
        type: 'input',
        name: 'google.projectId',
        message: 'Google Cloud Project ID (for Imagen):',
        default: existingConfig.google?.projectId || '',
        when: (answers) => ['imagen', 'ask'].includes(answers.imageProvider)
      });
      
      questions.push({
        type: 'input',
        name: 'google.serviceAccountKey',
        message: 'Google Service Account JSON (paste path or content):',
        default: existingConfig.google?.serviceAccountKey || '',
        when: (answers) => ['imagen', 'ask'].includes(answers.imageProvider)
      });
      
      questions.push({
        type: 'input',
        name: 'openai.apiKey',
        message: 'OpenAI API Key (for DALL-E):',
        default: existingConfig.openai?.apiKey || '',
        when: (answers) => ['dalle', 'ask'].includes(answers.imageProvider)
      });
      
      questions.push({
        type: 'input',
        name: 'stability.apiKey',
        message: 'Stability AI API Key:',
        default: existingConfig.stability?.apiKey || '',
        when: (answers) => ['stability', 'ask'].includes(answers.imageProvider)
      });
      
      questions.push({
        type: 'confirm',
        name: 'googleDocs.enabled',
        message: 'Enable Google Docs integration?',
        default: existingConfig.googleDocs?.enabled || false
      });
      
      questions.push({
        type: 'list',
        name: 'defaultFormat',
        message: 'Default document format:',
        choices: ['docx', 'google-doc', 'md', 'html', 'pdf'],
        default: existingConfig.defaultFormat || 'docx'
      });
      
      questions.push({
        type: 'number',
        name: 'defaultImageWidth',
        message: 'Default image width (inches):',
        default: existingConfig.defaultImageWidth || 5
      });
      
      const answers = await inquirer.prompt(questions);
      
      // Merge with existing config
      const newConfig = {
        ...existingConfig,
        ...answers,
        google: { ...existingConfig.google, ...answers.google },
        openai: { ...existingConfig.openai, ...answers.openai },
        stability: { ...existingConfig.stability, ...answers.stability },
        googleDocs: { ...existingConfig.googleDocs, ...answers.googleDocs },
        setup: {
          lastSetup: new Date().toISOString(),
          version: '1.0.0'
        }
      };
      
      // Save config
      const configPath = getConfigPath();
      fs.mkdirSync(path.dirname(configPath), { recursive: true });
      fs.writeFileSync(configPath, JSON.stringify(newConfig, null, 2));
      
      console.log(chalk.green('\n✓ Configuration saved to:'), configPath);
      console.log(chalk.dim('\nTip: You can also manually edit this file or use:'));
      console.log(chalk.dim('  imagen-doc config set <key> <value>\n'));
      
    } catch (error) {
      console.error(chalk.red('Setup failed:'), error.message);
      process.exit(1);
    }
  });

function getNestedValue(obj, path) {
  return path.split('.').reduce((current, key) => current?.[key], obj);
}

setupCommand
  .usage('[options]')
  .example([
    ['setup --check', 'Check current configuration'],
    ['setup --interactive', 'Run setup wizard'],
  ]);