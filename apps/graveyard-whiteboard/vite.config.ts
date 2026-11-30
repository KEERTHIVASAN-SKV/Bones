// apps/graveyard-whiteboard/vite.config.ts (the same setup as the Cursed Checklist)
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

// Where the app is served from. '/' for the dev server and for a root deploy; the Pages workflow sets
// BASE_PATH to the app's sub-path (for example '/Bones/graveyard-whiteboard/'). It must start and end with '/'.
const base = process.env.BASE_PATH ?? '/';
// Each segment: letters, digits, ".", "_", "-", but not only dots ("." and ".." are path steps, not names).
if (!/^\/((?!\.+\/)[A-Za-z0-9._-]+\/)*$/.test(base)) {
  throw new Error(`BASE_PATH must start and end with "/", with name segments of letters, digits, ".", "_", "-": got "${base}"`);
}

export default defineConfig({
  base,
  plugins: [react()],
  resolve: {
    // The kernel, the coordinator core and the shared app logic are imported from source through
    // aliases (no publishing). Exact matches, so '@bones/app-kit/testing' is not read as a path
    // inside '@bones/app-kit'. shared/ has no React and no other bare imports (design "Shared code").
    alias: [
      { find: /^@bones\/kernel$/, replacement: path.resolve(import.meta.dirname, '../../kernel/src/index.ts') },
      { find: /^@bones\/coordinator$/, replacement: path.resolve(import.meta.dirname, '../../coordinator/src/index.ts') },
      { find: /^@bones\/app-kit$/, replacement: path.resolve(import.meta.dirname, '../../shared/src/index.ts') },
      { find: /^@bones\/app-kit\/testing$/, replacement: path.resolve(import.meta.dirname, '../../shared/src/test-support.ts') },
      { find: /^@bones\/app-kit\/theme\.css$/, replacement: path.resolve(import.meta.dirname, '../../shared/src/theme.css') },
    ],
  },
  build: {
    rollupOptions: {
      // Two pages in ONE build, so they share an origin (BroadcastChannel does not cross origins):
      // the app, and the control page that runs the coordinator.
      input: {
        main: path.resolve(import.meta.dirname, 'index.html'),
        control: path.resolve(import.meta.dirname, 'control.html'),
      },
    },
  },
});
