import { assertUniqueTestIds } from '../testExecution';
// CLI/browser harness only: importing the complete regression catalog must not
// be a side effect of an in-app Health helper. The stable CL10 ID is retained.
const assert=(ok)=>{if(!ok)throw new Error('Cancelled run produced results');};
/** @type {import('./testTypes').FoundationTest[]} */
export const LOCAL_RUNNER_TESTS=[
 ['CL10','Canonical registry rejects duplicate IDs; cancelled run starts no tests or stale results',async()=>{
  let rejected=false;
  try{assertUniqueTestIds([['FIX01'],['FIX01']]);}catch(error){rejected=error.message==='DUPLICATE_TEST_ID';}
  assert(rejected);assertUniqueTestIds([['FIX01'],['FIX02']]);
  const {runFoundationTests}=await import('./foundationTests');
  for (const ids of [[], ['T01', 'NOT_REGISTERED']]) {
    let error;
    try { await runFoundationTests({ids}); } catch (caught) { error=caught; }
    assert(error?.message === (ids.length ? 'UNKNOWN_TEST_ID' : 'INVALID_TEST_SELECTION'));
  }
  const {runHealth}=await import('../health/runner');
  const finalCase = new AbortController();
  for (const [suiteId, expected] of [['missing','HEALTH_RUN_EMPTY_PLAN'], ['H01','HEALTH_RUN_CANCELLED']]) {
    let error;
    try {
      await runHealth({suiteId,signal:finalCase.signal,onProgress:(done,total)=>{if(done===total)finalCase.abort();}});
    } catch (caught) { error=caught; }
    assert(error?.message === expected);
  }
  const controller=new AbortController();controller.abort();assert((await runFoundationTests({signal:controller.signal})).length===0);
 }],
];
