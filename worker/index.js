// Cloudflare entry point. The Supabase address and public key are written into
// config.generated.js by `npm run build` from the build variables, so there's
// nothing extra to set up in Cloudflare.
import config from './config.generated.js';
import { handle } from './handler.js';

export default {
  fetch(request, env) {
    return handle(request, { ...env, ...config });
  },
};
