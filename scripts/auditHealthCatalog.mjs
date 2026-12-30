import { readdir, readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { syntaxNodes } from '../src/foundation/inspection/sourceRules.js';

// Audit the executed catalog against its actual registration expressions. This
// records source predicates and observed evidence, never infers live behavior.
export async function writeHealthAudit(root, directory, registry, report, tests) {
  const sources=new Map(), folder=path.join(root,'src/foundation/health/cases');
  const helpers=new Map(), testsFolder=path.join(root,'src/foundation/tests');
  const canonical = new Map(tests.map(test => [test.id,test]));
  if (canonical.size !== tests.length) throw new Error('Duplicate Foundation result ID');
  const byCase = new Map(registry.map(row => [row.id,row]));
  const requirementIds = new Set();
  for (const row of report.localRegressionRequirements) {
    const source = byCase.get(row.id);
    if (!source || requirementIds.has(row.id) || (source.executionLocation === 'LOCAL_BROWSER') !== row.localOnly)
      throw new Error('Invalid local requirement: '+row.id);
    requirementIds.add(row.id);
    for (const script of row.tests.match(/scripts\/[\w./-]+\.mjs/g) || []) {
      await readFile(path.join(root,script),'utf8');
    }
  }
  for (const row of registry) {
    if (row.executionLocation === 'LOCAL_BROWSER' && !requirementIds.has(row.id))
      throw new Error('Missing local requirement: '+row.id);
  }
  for (const file of await readdir(testsFolder)) {
    if (!/\.(js|jsx)$/.test(file)) continue;
    const code=await readFile(path.join(testsFolder,file),'utf8');
    for (const node of syntaxNodes(code)) {
      if (node.type !== 'ArrayExpression' || node.elements.length !== 3) continue;
      const [id, title, runner] = node.elements;
      if (!id || !title || !runner) continue;
      // Clock-wrapped helpers still contain the measured predicate. The Sun
      // boundaries generate twelve ID/title pairs from one source assertion.
      let matches;
      if (id.type === 'Literal' && title.type === 'Literal') {
        const test = canonical.get(id.value);
        matches = test?.name === title.value ? [test] : [];
      } else if (id.type === 'TemplateLiteral' && title.type === 'TemplateLiteral') {
        const prefix=id.quasis[0].value.cooked, suffix=title.quasis.at(-1).value.cooked;
        if (!prefix || !suffix) continue;
        matches = tests.filter(test => test.id.startsWith(prefix) && test.name.endsWith(suffix));
      } else continue;
      if (!matches.length) continue;
      const callback = runner.type === 'CallExpression' ? runner.arguments.find(a=>a.type==='ArrowFunctionExpression' || a.type==='FunctionExpression') : runner;
      const body=callback?.body;
      const uniformResult = node => node?.type === 'Literal' || node?.name === 'undefined';
      const empty = !body || uniformResult(body) || (body.type==='BlockStatement' && body.body.every(s=>s.type==='EmptyStatement' || (s.type==='ReturnStatement' && (!s.argument || uniformResult(s.argument)))));
      for (const test of matches) {
        if (empty) throw new Error('Empty or unconditional registered helper: '+test.id);
        if (helpers.has(test.id)) throw new Error('Ambiguous registered helper source: '+test.id);
        helpers.set(test.id,{file:`src/foundation/tests/${file}`,line:code.slice(0,node.start).split('\n').length,sha256:createHash('sha256').update(code).digest('hex')});
      }
    }
  }
  for(const file of await readdir(folder)) {
    if(!file.endsWith('.js'))continue;
    const code=await readFile(path.join(folder,file),'utf8');
    for(const node of syntaxNodes(code).filter(n=>n.type==='CallExpression')) {
      const id=node.arguments?.find(arg=>arg.type==='Literal' && /^H\d{2}-\d{3}$/.test(arg.value))?.value;
      if(!id)continue;
      sources.set(id,{file:`src/foundation/health/cases/${file}`,line:code.slice(0,node.start).split('\n').length,
        registration:code.slice(node.start,node.end),sha256:createHash('sha256').update(code).digest('hex')});
    }
  }
  const securityGroups=await readFile(path.join(folder,'h12.js'),'utf8');
  const groupLine=securityGroups.split('\n').findIndex(line=>line.startsWith('const groups='))+1;
  const cases=registry.map(def=>{
    const result=report.cases.find(row=>row.id===def.id);
    const source=sources.get(def.id) || (/^H12-0(0[1-9]|1[0-9]|20)$/.test(def.id) ? {file:'src/foundation/health/cases/h12.js',line:groupLine,registration:securityGroups} : null);
    if (def.active !== Boolean(result)) throw new Error('Unexpected Health dispatch: '+def.id);
    if(!source)throw new Error(`Missing audit source ${def.id}`);
    if(def.active && !def.hasRunner)throw new Error(`Missing runner ${def.id}`);
    const executed=result?.evidence?.actual?.executed || [];
    const helperAssertions=executed.map(id=>({id,source:helpers.get(id)||null,localExecution:tests.find(test=>test.id===id)||null}));
    for (const helper of helperAssertions) {
      if (!helper.source || !helper.localExecution) throw new Error(`Missing canonical helper source/execution: ${def.id} / ${helper.id}`);
    }
    return {...def,source,helperAssertions,result:result?{status:result.status,assertion:result.assertion,evidence:result.evidence,execution:result.execution}:null,
      evidenceEnvironment:result?(def.runnerType==='BACKEND'?'LOCAL_STUB_BACKEND_UNAVAILABLE':def.runnerType==='DOM'?'LOCAL_BROWSER_DOM':def.runnerType==='STATIC'?'BUILD_TIME_STATIC':'LOCAL_BROWSER_SYNTHETIC_OR_META'):'SEPARATE_ACCEPTANCE_REQUIREMENT'};
  });
  // The normal full gate always validates registrations and helper sources.
  // Writing the larger review artifacts is opt-in.
  if (!directory) return;
  await mkdir(directory,{recursive:true});
  await writeFile(path.join(directory,'case-audit.json'),JSON.stringify({buildMarker:report.buildMarker,catalog:report.healthCatalogVersion,cases,tests},null,2)+'\n');
  const cell=value=>String(value).replaceAll('|','\\|').replaceAll('\n',' ');
  const lines=['# Executable Health audit — '+report.healthCatalogVersion,'','Generated by scripts/auditHealthCatalog.mjs from the actual runtime registry, source registrations and isolated local run. Full predicates, expected/actual values, evidence classes and versions: [case-audit.json](case-audit.json). BLOCKED backend prerequisites are not hosted failures or inferred success.','',
    '| ID | Requirement / claim | Actual control and assertion | Evidence / environment |','|---|---|---|---|'];
  for(const row of cases) lines.push(`| ${row.id} | ${cell(row.description)} | [${row.runnerType}: ${cell(row.title)}](../../../../${row.source.file}#L${row.source.line}) — ${row.active?'predicate and evidence captured in JSON':row.executionLocation+' / tracked, not dispatched'}${row.helperAssertions.length?' · '+row.helperAssertions.map(h=>h.id).join(', '):''} | ${row.result?.status||'NOT EXECUTED'} · ${row.evidenceEnvironment} |`);
  await writeFile(path.join(directory,'case-audit.md'),lines.join('\n')+'\n');
}
