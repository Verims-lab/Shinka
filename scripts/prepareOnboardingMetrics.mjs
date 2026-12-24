import { randomBytes } from 'node:crypto';
const input=process.argv[2];let url;
try { url=new URL(input);if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.pathname!=='/')throw Error(); }
catch { console.error('Usage: node scripts/prepareOnboardingMetrics.mjs https://your-app.example/');process.exit(1); }
const started=new Date(),expires=new Date(started.getTime()+25*60*1000),code=randomBytes(16).toString('hex');
url.hash=`shinka-olcum=${code}`;
console.log(JSON.stringify({settingName:'SHINKA_ONBOARDING_METRICS',settingValue:`${started.toISOString()}|${expires.toISOString()}|${code}`,testLink:url.href,logStartUtc:started.toISOString(),expiresUtc:expires.toISOString()},null,2));
