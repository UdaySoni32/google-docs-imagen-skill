/**
 * Config Command
 * 
 * View and modify configuration settings
 */

import { Command } from 'commander';
import chalk from 'chalk';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { checkConfig, getConfigPath, formatError } from '../lib/utils.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const configCommand = new Command('config')
  .name('config')
  .description('⚙️ View and modify configuration')
  .argument('[action]', 'Action: get|set|list|reset', 'list')
  .argument('[key]', 'Config key (for set action)')
  .argument('[value]', 'Config value (for set action)')
  .option('-g, --global', 'Use global config location')
  .option('-c, --config <path>', 'Use specific config file')
  .action(async (action, key, value, options) => {
    try {
      const configPath = options.config || getConfigPath(options.global);
      
      // Load or create config
      let config = {};
      if (fs.existsSync(configPath)) {
        config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
      }
      
      switch (action) {
        case 'get':
          if (!key) {
            console.log(chalk.red('Error: key required for get action'));
            process.exit(1);
          }
          const value_ = getNestedValue(config, key);
          console.log(value_ !== undefined ? value_ : '');
          break;
          
        case 'set':
          if (!key) {
            console.log(chalk.red('Error: key required for set action'));
            process.exit(1);
          }
          setNestedValue(config, key, value || 'true');
          fs.mkdirSync(path.dirname(configPath), { recursive: true });
          fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
          console.log(chalk.green(`✓ Set ${key} = ${value || 'true'}`));
          break;
          
        case 'delete':
        case 'del':
          if (!key) {
            console.log(chalk.red('Error: key required for delete action'));
            process.exit(1);
          }
          deleteNestedValue(config, key);
          fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
          console.log(chalk.green(`✓ Deleted ${key}`));
          break;
          
        case 'reset':
          fs.unlinkSync(configPath);
          console.log(chalk.green('✓ Config reset to defaults'));
          break;
          
        case 'list':
        default:
          // Get full config
          const currentConfig = await checkConfig();
          console.log(chalk.bold('\n📋 Configuration\n'));
          console.log(chalk.dim(`Config file: ${configPath}\n`));
          
          // Pretty print config
          console.log(formatConfig(currentConfig));
          break;
      }
      
    } catch (error) {
      formatError(error);
      process.exit(1);
    }
  });

export const configPathCommand = new Command('config-path')
  .name('config-path')
  .description('📍 Show config file location')
  .action(() => {
    console.log(getConfigPath());
  });

function getNestedValue(obj, path) {
  return path.split('.').reduce((current, key) => current?.[key], obj);
}

function setNestedValue(obj, path, value) {
  const keys = path.split('.');
  const lastKey = keys.pop();
  const target = keys.reduce((current, key) => {
    if (!current[key]) current[key] = {};
    return current[key];
  }, obj);
  
  // Try to parse as JSON for objects/arrays
  try {
    target[lastKey] = JSON.parse(value);
  } catch {
    target[lastKey] = value;
  }
}

function deleteNestedValue(obj, path) {
  const keys = path.split('.');
  const lastKey = keys.pop();
  const target = keys.reduce((current, key) => current?.[key], obj);
  if (target) delete target[lastKey];
}

function formatConfig(config, prefix = '') {
  const lines = [];
  
  for (const [key, value] of Object.entries(config)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      lines.push(chalk.cyan(`${fullKey}:`));
      lines.push(...formatConfig(value, fullKey).map(l => '  ' + l));
    } else if (Array.isArray(value)) {
      console.log(chalk.cyan(`${fullKey}:`), chalk.dim(JSON.stringify(value)));
    } else if (typeof value === 'string' && (key.includes('key') || key.includes('secret') || key.includes('token'))) {
      lines.push(`  ${chalk.yellow(key)}: ${value ? '••••••••' : chalk.dim('(not set)')}`);
    } else {
      lines.push(`  ${chalk.yellow(key)}: ${chalk.green(value ?? chalk.dim('(not set)')}`);
    }
  }
  
  return lines.join('\n');
}

configCommand
  .usage('[action] [key] [value]')
  .example([
    ['config list', 'Show all config'],
    ['config get google.projectId', 'Get specific value'],
    ['config set defaultFormat docx', 'Set a value'],
    ['config delete openai.apiKey', 'Delete a value'],
    ['config reset', 'Reset to defaults'],
  ]);