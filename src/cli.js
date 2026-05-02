#!/usr/bin/env node

/**
 * Imagen-Doc CLI - Main Entry Point
 * 
 * A CLI tool for AI coding agents (Claude Code, Cursor, etc.)
 * to generate images using AI and create documents with them.
 * 
 * Supports:
 * - Google Imagen API
 * - OpenAI DALL-E 3
 * - Stability AI
 * - Local generation (future)
 * 
 * Document formats:
 * - Google Docs (via API)
 * - Microsoft Word (.docx)
 * - Markdown
 * - PDF
 */

import { Command } from 'commander';
import chalk from 'chalk';
import { generateImageCommand } from './commands/generate.js';
import { createDocCommand } from './commands/create-doc.js';
import { addImageCommand } from './commands/add-image.js';
import { batchCommand } from './commands/batch.js';
import { setupCommand } from './commands/setup.js';
import { configCommand } from './commands/config.js';
import { interactiveCommand } from './commands/interactive.js';
import { checkConfig, printBanner } from './lib/utils.js';

// Create program
const program = new Command();

// Configure CLI
program
  .name('imagen-doc')
  .description(chalk.cyan('🎨 AI Image Generation & Document Creation CLI for Coding Agents'))
  .version('1.0.0')
  .option('-v, --verbose', 'Enable verbose logging')
  .option('-q, --quiet', 'Suppress output (for agent use)')
  .hook('preAction', (thisCommand) => {
    const opts = thisCommand.opts();
    if (opts.verbose) {
      process.env.VERBOSE = 'true';
    }
    if (opts.quiet) {
      process.env.QUIET = 'true';
    }
  });

// Register commands
program.addCommand(generateImageCommand);
program.addCommand(createDocCommand);
program.addCommand(addImageCommand);
program.addCommand(batchCommand);
program.addCommand(setupCommand);
program.addCommand(configCommand);
program.addCommand(interactiveCommand);

// Add hidden agent command for programmatic use
const agentCommand = new Command('agent');
agentCommand
  .description('Agent-friendly JSON interface')
  .argument('<action>', 'Action to perform')
  .argument('[params]', 'JSON parameters')
  .action(async (action, params) => {
    const config = await checkConfig();
    const { agentInterface } = await import('./lib/agent.js');
    const parsedParams = params ? JSON.parse(params) : {};
    const result = await agentInterface(action, parsedParams, config);
    console.log(JSON.stringify(result, null, 2));
  });
program.addCommand(agentCommand, { hidden: true });

// Add pipe command for stdin input (useful for agents)
const pipeCommand = new Command('pipe');
pipeCommand
  .description('Read action from stdin (for piping from agents)')
  .action(async () => {
    let input = '';
    process.stdin.on('data', (chunk) => input += chunk);
    process.stdin.on('end', async () => {
      try {
        const { action, params } = JSON.parse(input);
        const config = await checkConfig();
        const { agentInterface } = await import('./lib/agent.js');
        const result = await agentInterface(action, params || {}, config);
        console.log(JSON.stringify(result, null, 2));
      } catch (error) {
        console.error(JSON.stringify({ success: false, error: error.message }));
      }
    });
  });
program.addCommand(pipeCommand, { hidden: true });

// Main command - if no command provided, show help
program.action(() => {
  printBanner();
  program.help();
});

// Parse and execute
program.parseAsync(process.argv).catch((error) => {
  console.error(chalk.red('Error:'), error.message);
  process.exit(1);
});

// Print banner on help
program.on('--help', () => {
  printBanner();
  console.log();
  console.log(chalk.dim('  Examples:'));
  console.log(chalk.dim('    $ imagen-doc generate "a cute cat"'));
  console.log(chalk.dim('    $ imagen-doc create-doc --title "My Report" --images "chart,graph"'));
  console.log(chalk.dim('    $ echo \'{"action":"generate","params":{"prompt":"a sunset"}}\' | imagen-doc pipe'));
  console.log();
});

// Export for programmatic use
export { program };

// Helper to show banner
export function printBanner() {
  console.log(chalk.cyan(`
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║   🎨  Imagen-Doc CLI  v1.0.0                              ║
║   AI Image Generation & Document Creation                 ║
║   For Coding Agents (Claude Code, Cursor, etc.)          ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
  `));
}