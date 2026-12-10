import { defineConfig } from 'vitest/config';

// Syncfusion liefert ES-Module, kennzeichnet sie aber nicht so. Darum muss Vitest sie selbst laden.
export default defineConfig({ test: { server: { deps: { inline: [/@syncfusion/] } } } });
