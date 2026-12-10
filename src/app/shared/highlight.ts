import hljs from 'highlight.js/lib/core';
import bash from 'highlight.js/lib/languages/bash';
import css from 'highlight.js/lib/languages/css';
import dockerfile from 'highlight.js/lib/languages/dockerfile';
import json from 'highlight.js/lib/languages/json';
import protobuf from 'highlight.js/lib/languages/protobuf';
import python from 'highlight.js/lib/languages/python';
import typescript from 'highlight.js/lib/languages/typescript';
import xml from 'highlight.js/lib/languages/xml';
import yaml from 'highlight.js/lib/languages/yaml';

const languages = {
  bash,
  css,
  dockerfile,
  html: xml,
  json,
  proto: protobuf,
  py: python,
  python,
  ts: typescript,
  typescript,
  xml,
  yaml,
};
for (const [name, language] of Object.entries(languages)) hljs.registerLanguage(name, language);

/** HTML with colored code. Unknown languages stay in one color. HTML in the code is always escaped. */
export function highlight(code: string, language = ''): string {
  if (hljs.getLanguage(language)) return hljs.highlight(code, { language }).value;
  return code.replace(/[&<>]/g, (char) => `&#${char.charCodeAt(0)};`);
}

/** Loads a text file of the demo. If it is missing, some servers return the start page instead. */
export async function loadText(path: string, signal: AbortSignal): Promise<string> {
  const response = await fetch(path, { signal });
  if (!response.ok || response.headers.get('content-type')?.includes('text/html')) {
    throw new Error(`${path} is missing`);
  }
  return response.text();
}
