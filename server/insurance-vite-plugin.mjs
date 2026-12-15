import { loadEnv } from 'vite';
import { handleInsurance } from './insurance-handler.mjs';

/** Mount the same API used by Vercel inside `npm run dev`, without leaking the secret key. */
export function insuranceDevPlugin() {
  return {
    name: 'further-insurance-dev-api',
    configureServer(server) {
      const { CMS_MARKETPLACE_API_KEY } = loadEnv(server.config.mode, server.config.root, '');
      server.middlewares.use('/api/insurance', (req, res) =>
        handleInsurance(req, res, { apiKey: CMS_MARKETPLACE_API_KEY || '' })
      );
    }
  };
}
