import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
export default defineConfig({
  plugins: [react(), tailwind()],
  server: {
    watch: {
      ignored: [
        '**/.local/**',
        '**/supabase/.temp/**',
        '**/test-results/**',
        '**/playwright-report/**',
      ],
    },
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'supabase-vendor',
              test: /node_modules[\\/]@supabase[\\/]/,
            },
            {
              name: 'phone-vendor',
              test: /node_modules[\\/]libphonenumber-js[\\/]/,
            },
            { name: 'schema-vendor', test: /node_modules[\\/]zod[\\/]/ },
            {
              name: 'react-vendor',
              test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/,
            },
          ],
        },
      },
    },
  },
});
