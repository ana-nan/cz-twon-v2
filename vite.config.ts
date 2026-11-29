import { readTextRuns } from './src/data/postText';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

import { wishingPond } from './server/wishing-pond.mjs';
import { initialWishes } from './src/data/wishes';

import { expertTalks } from './server/expert-talks.mjs';
import { seedTalks, archiveQuestions } from './src/data/expertTalks';

export default defineConfig({
  plugins: [react(), wishingPond(initialWishes, undefined, readTextRuns), expertTalks(seedTalks, archiveQuestions, undefined, readTextRuns)],
  base: './',
  server: { port: 5173, strictPort: true, watch: { ignored: ['**/.town-data/**'] }, fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.town-data/**'] } },
});
