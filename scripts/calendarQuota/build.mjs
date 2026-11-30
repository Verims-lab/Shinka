import path from 'node:path';
import { build } from 'vite';
import { pathToFileURL } from 'node:url';

export async function bundle(root, source, outDir) {
  const platform = 'const clients = new WeakMap(); export const bindRequest=(req,raw)=>clients.set(req,raw); export const createClientFromRequest=req=>clients.get(req); export const secrets={get:key=>key==="SHINKA_TERMS_VERSION"?"fixture":undefined};';
  const plugin = {
    name:'calendar-quota-only-loopback',
    resolveId(id) {
      if (id.startsWith('sut:')) return path.resolve(source, id.slice(4));
      if (id === 'npm:@base44/sdk@0.8.54' || id === 'base44:runtime' || id === 'calendar:platform') return '\0calendar:platform';
      if (id === 'virtual:shinka-static-evidence' || id === '@/api/base44Client') return '\0calendar:unused';
      if (id.startsWith('@/')) return this.resolve(path.resolve(source, 'src', id.slice(2)));
    },
    load(id) {
      if (id === '\0calendar:platform') return platform;
      if (id === '\0calendar:unused') return 'export default {}; export const base44={};';
    },
  };
  await build({root,configFile:false,logLevel:'silent',plugins:[plugin],build:{ssr:path.join(root,'scripts/calendarQuota/runtime.mjs'),
    outDir,emptyOutDir:true,minify:false,sourcemap:true,rollupOptions:{output:{entryFileNames:'runner.mjs'}}}});
  return import(pathToFileURL(path.join(outDir,'runner.mjs')).href);
}
