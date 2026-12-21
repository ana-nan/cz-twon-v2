import { readTextRuns } from './src/data/postText';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

import { wishingPond } from './server/wishing-pond.mjs';
import { initialWishes } from './src/data/wishes';

import { expertTalks } from './server/expert-talks.mjs';
import { seedTalks, archiveQuestions } from './src/data/expertTalks';
import { accountPermissions } from './server/permissions.mjs';
import { plaza } from './server/plaza.mjs';
import { sharedPosts } from './server/shared-posts.mjs';
import { publicPost, isSharedPostId } from './src/data/sharedPost';

export default defineConfig({
  plugins: [
    react(),
    accountPermissions(),
    plaza(),
    wishingPond(initialWishes, undefined, readTextRuns),
    expertTalks(seedTalks, archiveQuestions, undefined, readTextRuns),
    sharedPosts({ publicPost, isSharedPostId }),
  ],
  base: './',
  server: { port: 5173, strictPort: true, watch: { ignored: ['**/.town-data/**'] }, fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.town-data/**'] } },
});
