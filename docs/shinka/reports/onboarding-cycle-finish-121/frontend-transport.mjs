import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

// Optional second experiment. Use the lockfile frontend SDK's actual HTTP POST
// for the service call. The sole accepted route dispatches the same native entry.
export async function frontendTransport(source, packageDir, invoke) {
  const locked=JSON.parse(await readFile(path.join(source,'package-lock.json'),'utf8')).packages['node_modules/@base44/sdk'];
  const manifest=JSON.parse(await readFile(path.join(packageDir,'package.json'),'utf8'));
  assert.equal(manifest.version,locked.version);
  const {createClient}=await import(pathToFileURL(path.resolve(packageDir,manifest.main)));
  const wire=[];
  const server=createServer(async(req,res)=>{
    const event={method:req.method,path:req.url,status:null};wire.push(event);
    try {
      assert.equal(req.method,'POST');
      assert.equal(req.url,'/api/apps/synthetic/functions/onboarding');
      let buf='';for await(const chunk of req)buf+=chunk;
      const body=JSON.parse(buf);event.action=body.action;
      const result=await invoke('onboarding',body);
      event.status=200;res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(result.data));
    }catch(error){
      event.status=error.status||500;
      res.writeHead(event.status,{'Content-Type':'application/json'});res.end(JSON.stringify(error.data||{error_code:'SYNTHETIC_TEST_FAILURE'}));
    }
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  const origin='http://127.0.0.1:'+server.address().port;
  return {client:createClient({appId:'synthetic',token:'fixture',serverUrl:origin,appBaseUrl:origin,analytics:{enabled:false}}),
    result:{sdkVersion:manifest.version,lockIntegrity:locked.integrity,transport:'SDK Axios on Node/loopback',wire},
    close:()=>new Promise(resolve=>server.close(resolve))};
}
