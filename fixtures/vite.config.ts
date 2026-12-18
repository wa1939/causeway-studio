// Fixture-only Vite config. Serves the real app with the fake Supabase client on port 4731.
// Run from the repo root:  npx vite --config fixtures/vite.config.ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');

export default defineConfig({
  root: here,
  publicDir: path.resolve(root, 'public'),
  plugins: [react()],
  server: { port: 4731, strictPort: true, host: '127.0.0.1', fs: { allow: [root] } },
  preview: { port: 4731, strictPort: true, host: '127.0.0.1' },
  resolve: {
    alias: [
      // Must come before the generic '@' alias: swap only the Supabase client module.
      { find: /^@\/integrations\/supabase\/client$/, replacement: path.resolve(here, 'mock/supabase.ts') },
      { find: /^@\//, replacement: path.resolve(root, 'src') + '/' },
    ],
  },
  define: {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify('http://127.0.0.1:4731'),
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify('fixture-not-a-key'),
    'import.meta.env.VITE_SUPABASE_PROJECT_ID': JSON.stringify('fixture-project'),
    // SSO configured for the /login screen: a fictional Entra ID tenant named Acme.
    'import.meta.env.VITE_SSO_PROVIDER': JSON.stringify('azure'),
    'import.meta.env.VITE_SSO_LABEL': JSON.stringify('المتابعة عبر Acme SSO'),
    'import.meta.env.VITE_SSO_DOMAIN': JSON.stringify('acme.example.test'),
    'import.meta.env.VITE_SSO_SCOPES': JSON.stringify(''),
    'import.meta.env.VITE_SSO_ONLY': JSON.stringify('false'),
  },
});
