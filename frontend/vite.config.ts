import { defineConfig, loadEnv, type ProxyOptions } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const target = (env.DEV_API_PROXY_TARGET || 'http://localhost:4000').replace(/\/+$/, '');
  const targetOrigin = new URL(target).origin;
  const proxy: ProxyOptions = {
    target,
    changeOrigin: true,
    secure: true,
    configure: (p) => {
      p.on('proxyReq', (req) => {
        if (req.getHeader('origin')) req.setHeader('origin', targetOrigin);
      });
    },
  };
  return {
    plugins: [react()],
    server: {
      port: 5173,
      strictPort: true,
      proxy: { '/v1': proxy, '/dev-storage': proxy },
    },
    preview: { port: 4173 },
    build: { sourcemap: false, target: 'es2022' },
  };
});
