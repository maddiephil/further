import { insuranceDevPlugin } from './server/insurance-vite-plugin.mjs';
import { handlePharmacySheet } from './server/pharmacy-handler.mjs';
import { handleMedicationEvidence } from './server/medication-evidence-handler.mjs';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), insuranceDevPlugin(), {
      name: 'dev-medication-evidence-proxy',
      configureServer(server) {
        server.middlewares.use('/api/medication-evidence', (req,res)=> handleMedicationEvidence(req,res));
      }
    }, {
      name: 'dev-pharmacy-sheet-proxy',
      configureServer(server) {
        server.middlewares.use('/api/pharmacies', (req, res) =>
          handlePharmacySheet(req, res, { sheetUrl: env.PHARMACY_CSV_URL || '' }));
      }
    }],
  };
});
