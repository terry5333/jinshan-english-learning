import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'firebase-vendor',
              test: /node_modules[/\\](?:firebase|@firebase)[/\\]/,
              minSize: 20_000,
              priority: 20,
            },
            {
              name: 'vendor',
              test: /node_modules[/\\]/,
              minSize: 20_000,
              maxSize: 350_000,
              priority: 10,
            },
          ],
        },
      },
    },
  },
});
