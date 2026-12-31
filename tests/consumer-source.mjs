import assert from 'node:assert/strict';
import fs from 'node:fs';

export const html = fs.readFileSync(process.env.IMAGE_PIPELINE_HTML || 'src/index.template.html', 'utf8');

// Load the actual Consumer helpers into a test VM without starting NodeCanvas.
export function source(name) {
  const match = new RegExp(`^      (?:async )?function ${name}\\(`, 'm').exec(html);
  assert.ok(match, `Consumer function ${name} exists`);
  const start = match.index + match[0].length;
  const next = /\n {6}(?:function |async function |const |let |if\(|\$|window\.|document\.)/.exec(html.slice(start));
  return html.slice(match.index, next ? start + next.index : undefined).trim();
}
