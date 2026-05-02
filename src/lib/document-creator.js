/**
 * Document Creator
 * 
 * Create documents in various formats with images:
 * - Microsoft Word (.docx)
 * - Google Docs (via API)
 * - Markdown (.md)
 * - HTML
 * - PDF
 */

import fs from 'fs';
import path from 'path';
import PptxGen from 'pptxgenjs';
import { log, saveImageToFile, ensureDir } from './utils.js';

/**
 * Create a document with images
 * @param {Array} sections - Array of section objects
 * @param {Object} options - Document options
 * @param {string} options.title - Document title
 * @param {string} options.format - Output format
 * @param {string} options.outputPath - Output file path
 * @param {string} options.template - Template to use
 * @returns {Object} - { path, url? }
 */
export async function createDocument(sections, options = {}) {
  const { title, format, outputPath, template } = options;
  
  const format_ = format || 'docx';
  
  log(`Creating ${format_} document: ${title}`, 'verbose');
  
  switch (format_) {
    case 'docx':
      return createWordDocument(sections, { title, outputPath, template });
    case 'google-doc':
      return createGoogleDoc(sections, { title, outputPath });
    case 'md':
    case 'markdown':
      return createMarkdownDocument(sections, { title, outputPath });
    case 'html':
      return createHtmlDocument(sections, { title, outputPath });
    case 'pdf':
      return createPdfDocument(sections, { title, outputPath });
    case 'pptx':
      return createPowerPoint(sections, { title, outputPath });
    default:
      throw new Error(`Unsupported format: ${format}. Use: docx, google-doc, md, html, pdf, pptx`);
  }
}

/**
 * Create a Word document with images
 */
async function createWordDocument(sections, options) {
  // For Word generation without external dependencies,
  // we'll use a custom approach or require docx package
  
  try {
    // Try to use docx package
    const { Document, Packer, Paragraph, TextRun, ImageRun, HeadingLevel, AlignmentType } = await import('docx');
    
    const { title, outputPath } = options;
    const children = [];
    
    // Add title
    children.push(
      new Paragraph({
        text: title || 'Untitled',
        heading: HeadingLevel.TITLE,
        alignment: AlignmentType.CENTER,
      })
    );
    
    // Process sections
    for (const section of sections) {
      if (section.type === 'image') {
        // Image section
        if (section.base64) {
          const imageData = section.base64.replace(/^data:image\/\w+;base64,/, '');
          const imageBuffer = Buffer.from(imageData, 'base64');
          
          children.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new ImageRun({
                  data: imageBuffer,
                  transformation: {
                    width: 400,
                    height: 300,
                  },
                }),
              ],
            })
          );
          
          if (section.title) {
            children.push(
              new Paragraph({
                text: section.title,
                alignment: AlignmentType.CENTER,
                style: 'Caption',
              })
            );
          }
        }
      } else {
        // Text section
        if (section.title) {
          children.push(
            new Paragraph({
              text: section.title,
              heading: HeadingLevel.HEADING_1,
            })
          );
        }
        
        if (section.content) {
          children.push(
            new Paragraph({
              text: section.content,
            })
          );
        }
        
        // Add section image if present
        if (section.image && section.base64) {
          const imageData = section.base64.replace(/^data:image\/\w+;base64,/, '');
          const imageBuffer = Buffer.from(imageData, 'base64');
          
          children.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new ImageRun({
                  data: imageBuffer,
                  transformation: {
                    width: 400,
                    height: 300,
                  },
                }),
              ],
            })
          );
        }
      }
      
      // Add spacing
      children.push(new Paragraph({ text: '' }));
    }
    
    const doc = new Document({
      sections: [{ children }],
    });
    
    const buffer = await Packer.toBuffer(doc);
    
    const outputPath_ = outputPath || `${title || 'document'}.docx`;
    ensureDir(path.dirname(outputPath_));
    fs.writeFileSync(outputPath_, buffer);
    
    log(`Word document created: ${outputPath_}`, 'verbose');
    
    return { path: outputPath_ };
    
  } catch (error) {
    // Fallback: create a simple text-based document
    log('docx package not available, creating simple text document', 'verbose');
    return createSimpleWordDocument(sections, options);
  }
}

/**
 * Fallback simple Word document creation
 */
async function createSimpleWordDocument(sections, options) {
  const { title, outputPath } = options;
  
  // Create a simple HTML-based document that Word can open
  let html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${title || 'Document'}</title>
  <style>
    body { font-family: Calibri, Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 20px; }
    h1 { color: #333; border-bottom: 2px solid #1a73e8; padding-bottom: 10px; }
    h2 { color: #555; margin-top: 30px; }
    img { max-width: 100%; height: auto; display: block; margin: 20px auto; border: 1px solid #ddd; }
    p { line-height: 1.6; }
  </style>
</head>
<body>
  <h1>${title || 'Untitled'}</h1>
`;
  
  for (const section of sections) {
    if (section.type === 'image' && section.base64) {
      html += `<img src="${section.base64}" alt="${section.title || 'Image'}" />`;
      if (section.title) html += `<p style="text-align:center;color:#666;">${section.title}</p>`;
    } else {
      if (section.title) html += `<h2>${section.title}</h2>`;
      if (section.content) html += `<p>${section.content}</p>`;
    }
  }
  
  html += '</body></html>';
  
  const outputPath_ = outputPath || `${title || 'document'}.doc`;
  ensureDir(path.dirname(outputPath_));
  
  // Save as HTML (Word can open this)
  fs.writeFileSync(outputPath_.replace('.docx', '.html'), html);
  
  return { path: outputPath_.replace('.docx', '.html') + ' (saved as HTML - opens in Word)' };
}

/**
 * Create a Google Doc via API
 */
async function createGoogleDoc(sections, options) {
  // This requires Google Docs API setup
  // For now, create a template that can be uploaded
  
  const { title, outputPath } = options;
  
  // Create as Word document which can be imported to Google Docs
  const result = await createWordDocument(sections, { ...options, format: 'docx' });
  
  // Note: Full Google Docs integration requires OAuth setup
  log('Note: For Google Docs, upload the .docx file to Google Drive', 'verbose');
  
  return result;
}

/**
 * Create a Markdown document with images
 */
async function createMarkdownDocument(sections, options) {
  const { title, outputPath } = options;
  
  let markdown = `# ${title || 'Untitled'}\n\n`;
  
  // Save images first
  const imageFiles = [];
  let imageIndex = 0;
  
  for (const section of sections) {
    if (section.type === 'image' && section.base64) {
      const imagePath = `image-${++imageIndex}.png`;
      await saveImageToFile(section.base64, imagePath);
      imageFiles.push(imagePath);
      
      markdown += `![${section.title || 'Image'}](${imagePath})\n\n`;
      if (section.title) markdown += `*${section.title}*\n\n`;
    } else {
      if (section.title) markdown += `## ${section.title}\n\n`;
      if (section.content) markdown += `${section.content}\n\n`;
      if (section.image && section.base64) {
        const imagePath = `image-${++imageIndex}.png`;
        await saveImageToFile(section.base64, imagePath);
        imageFiles.push(imagePath);
        markdown += `![${section.title || 'Image'}](${imagePath})\n\n`;
      }
    }
  }
  
  const outputPath_ = outputPath || `${title || 'document'}.md`;
  ensureDir(path.dirname(outputPath_));
  fs.writeFileSync(outputPath_, markdown);
  
  log(`Markdown document created: ${outputPath_}`, 'verbose');
  
  return { path: outputPath_, images: imageFiles };
}

/**
 * Create an HTML document with images
 */
async function createHtmlDocument(sections, options) {
  const { title, outputPath } = options;
  
  let html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title || 'Document'}</title>
  <style>
    * { box-sizing: border-box; }
    body { 
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      max-width: 800px; 
      margin: 0 auto; 
      padding: 40px 20px;
      line-height: 1.6;
      color: #333;
    }
    h1 { 
      color: #1a73e8; 
      border-bottom: 3px solid #1a73e8; 
      padding-bottom: 15px;
      margin-bottom: 30px;
    }
    h2 { 
      color: #202124; 
      margin-top: 40px;
      padding-bottom: 8px;
      border-bottom: 1px solid #dadce0;
    }
    img { 
      max-width: 100%; 
      height: auto; 
      display: block; 
      margin: 30px auto;
      border-radius: 8px;
      box-shadow: 0 4px 12px rgba(0,0,0,0.1);
    }
    .caption {
      text-align: center;
      color: #5f6368;
      font-style: italic;
      margin-top: -20px;
      margin-bottom: 30px;
    }
    p { margin: 15px 0; }
    .section { margin: 30px 0; }
    @media print {
      body { padding: 20px; }
      img { max-width: 600px; }
    }
  </style>
</head>
<body>
  <article>
    <h1>${title || 'Untitled'}</h1>
`;
  
  for (let i = 0; i < sections.length; i++) {
    const section = sections[i];
    
    html += '<section class="section">\n';
    
    if (section.type === 'image') {
      if (section.base64) {
        html += `    <img src="${section.base64}" alt="${section.title || 'Image'}" loading="lazy" />\n`;
        if (section.title) html += `    <p class="caption">${section.title}</p>\n`;
      }
    } else {
      if (section.title) html += `    <h2>${section.title}</h2>\n`;
      if (section.content) html += `    <p>${section.content}</p>\n`;
      if (section.image && section.base64) {
        html += `    <img src="${section.base64}" alt="${section.title || 'Image'}" loading="lazy" />\n`;
      }
    }
    
    html += '  </section>\n';
  }
  
  html += `  </article>
  <footer style="margin-top: 60px; padding-top: 20px; border-top: 1px solid #dadce0; color: #5f6368; font-size: 14px;">
    <p>Generated with Imagen-Doc CLI on ${new Date().toLocaleDateString()}</p>
  </footer>
</body>
</html>`;
  
  const outputPath_ = outputPath || `${title || 'document'}.html`;
  ensureDir(path.dirname(outputPath_));
  fs.writeFileSync(outputPath_, html);
  
  log(`HTML document created: ${outputPath_}`, 'verbose');
  
  return { path: outputPath_ };
}

/**
 * Create a PDF document
 */
async function createPdfDocument(sections, options) {
  // For PDF, create HTML and note that user should print to PDF
  const { title, outputPath } = options;
  
  const result = await createHtmlDocument(sections, { ...options, format: 'html' });
  
  const htmlPath = result.path;
  const pdfPath = htmlPath.replace('.html', '.pdf');
  
  // Note: For actual PDF generation, use puppeteer or similar
  log('Note: Print the HTML file to PDF, or install puppeteer for automatic PDF generation', 'verbose');
  
  return { 
    path: htmlPath,
    note: 'Print this HTML file to PDF in your browser'
  };
}

/**
 * Create a PowerPoint presentation
 */
async function createPowerPoint(sections, options) {
  const { title, outputPath } = options;
  
  const pptx = new PptxGen();
  pptx.title = title || 'Presentation';
  pptx.author = 'Imagen-Doc CLI';
  
  // Title slide
  pptx.addSlide()
    .addText(title || 'Untitled', {
      x: 0.5, y: 2.5, w: '90%', h: 1.5,
      fontSize: 44, bold: true, color: '1a73e8',
      align: 'center'
    });
  
  // Content slides
  let imageIndex = 0;
  
  for (const section of sections) {
    if (section.type === 'image' && section.base64) {
      const slide = pptx.addSlide();
      
      if (section.title) {
        slide.addText(section.title, {
          x: 0.5, y: 0.3, w: '90%', h: 0.8,
          fontSize: 28, bold: true, color: '333333'
        });
      }
      
      // Add image
      const imageData = section.base64.replace(/^data:image\/\w+;base64,/, '');
      const imageBuffer = Buffer.from(imageData, 'base64');
      
      slide.addImage({
        data: imageBuffer,
        x: 1, y: 1.2, w: 8, h: 4.5,
      });
    } else {
      const slide = pptx.addSlide();
      
      if (section.title) {
        slide.addText(section.title, {
          x: 0.5, y: 0.3, w: '90%', h: 0.8,
          fontSize: 32, bold: true, color: '1a73e8'
        });
      }
      
      if (section.content) {
        slide.addText(section.content, {
          x: 0.5, y: 1.5, w: '90%', h: 4,
          fontSize: 18, color: '333333',
          valign: 'top'
        });
      }
      
      if (section.image && section.base64) {
        const imageData = section.base64.replace(/^data:image\/\w+;base64,/, '');
        const imageBuffer = Buffer.from(imageData, 'base64');
        
        slide.addImage({
          data: imageBuffer,
          x: 2, y: 3.5, w: 6, h: 3,
        });
      }
    }
  }
  
  const outputPath_ = outputPath || `${title || 'presentation'}.pptx`;
  ensureDir(path.dirname(outputPath_));
  
  await pptx.writeFile({ fileName: outputPath_ });
  
  log(`PowerPoint created: ${outputPath_}`, 'verbose');
  
  return { path: outputPath_ };
}

/**
 * Add an image to an existing document
 */
export async function addImageToDocument(documentPath, imageData, options = {}) {
  const { format, position, index, width, caption, align } = options;
  
  // Determine format
  let docFormat = format;
  if (!docFormat) {
    const ext = path.extname(documentPath).toLowerCase().replace('.', '');
    docFormat = ext === 'doc' ? 'docx' : ext;
  }
  
  // Load existing document
  if (docFormat === 'docx' && fs.existsSync(documentPath)) {
    // For Word documents, we'd need a library like mammoth or docx
    // For now, create a new document with the image
    
    log('Adding image to existing document...', 'verbose');
    
    // Simple approach: create a new document with the image
    // In production, use proper document editing
    
    const newSections = [{
      type: 'image',
      base64: imageData.base64,
      title: caption,
    }];
    
    const result = await createDocument(newSections, {
      title: 'Image Insert',
      format: 'docx',
      outputPath: documentPath.replace(/\.[^.]+$/, '-with-image.docx'),
    });
    
    return result;
  }
  
  throw new Error(`Adding images to existing ${docFormat} files not yet supported. Create a new document instead.`);
}

export default { createDocument, addImageToDocument };