import { defineConfig } from 'vitest/config';

// Syncfusion ships ES modules but does not mark them as such. So Vitest has to load them itself.
export default defineConfig({ test: { server: { deps: { inline: [/@syncfusion/] } } } });
