import { createApp } from './app';

// Vercel invokes an exported Express app as a request handler.
// api/index.js is bundled from this file: run `npm run build:api` after changing server code.
export default createApp();
