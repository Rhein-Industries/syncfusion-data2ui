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

/** HTML mit eingefärbtem Code. Unbekannte Sprachen bleiben einfarbig, HTML im Code wird immer maskiert. */
export function highlight(code: string, language = ''): string {
  if (hljs.getLanguage(language)) return hljs.highlight(code, { language }).value;
  return code.replace(/[&<>]/g, (char) => `&#${char.charCodeAt(0)};`);
}

/** Lädt eine Textdatei der Demo. Fehlt sie, liefern manche Server stattdessen die Startseite. */
export async function loadText(path: string, signal: AbortSignal): Promise<string> {
  const response = await fetch(path, { signal });
  if (!response.ok || response.headers.get('content-type')?.includes('text/html')) {
    throw new Error(`${path} fehlt`);
  }
  return response.text();
}
