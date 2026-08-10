import { createServer } from 'vite';

function readFlag(name, fallback = undefined) {
  const index = process.argv.indexOf(name);
  if (index === -1) return fallback;
  const value = process.argv[index + 1];
  if (!value || value.startsWith('--')) return true;
  return value;
}

const hostValue = readFlag('--host');
const portValue = readFlag('--port');

const server = await createServer({
  configFile: false,
  root: process.cwd(),
  appType: 'spa',
  server: {
    host: hostValue === true ? true : hostValue || undefined,
    port: portValue ? Number(portValue) : undefined,
  },
  optimizeDeps: {
    noDiscovery: true,
  },
});

await server.listen();
server.printUrls();
