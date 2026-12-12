import http from 'k6/http';
import exec from 'k6/execution';
import { Trend, Rate } from 'k6/metrics';

const criticalOk = new Rate('critical_ok');
const criticalMs = new Trend('critical_ms', true);
const scenarios = {};
for (const [i, phase, rate] of [[0,'baseline',4],[1,'pressure',40],[2,'recovery',4]]) {
  for (const [lane,rps] of [['critical',10],['low',rate]]) {
    scenarios[phase+'_'+lane] = {
      executor: 'constant-arrival-rate', rate: rps, timeUnit: '1s',
      startTime: (i*5)+'s', duration: '4990ms', gracefulStop: '2s',
      preAllocatedVUs: lane==='critical' ? 5 : 12,
    };
  }
}
export const options = {
  scenarios, noConnectionReuse: true, discardResponseBodies: false,
  thresholds: { critical_ok: ['rate==1'], critical_ms: ['p(95)<=100'], dropped_iterations: ['count==0'] },
};
export default function () {
  const [phase,lane] = exec.scenario.name.split('_');
  const seq = exec.scenario.iterationInTest;
  const id = phase+'_'+lane+'_'+seq;
  const started = Date.now();
  const r = http.get('http://127.0.0.1:'+__ENV.PORT+'/'+id, {
    redirects: 0, timeout:'1s', responseCallback:http.expectedStatuses(200,429),
  });
  const elapsed = Date.now()-started;
  const ok = r.status===200 && r.body===id;
  if (lane==='critical') {
    criticalOk.add(ok);
    if (ok) criticalMs.add(elapsed);
  }
  console.log(JSON.stringify({id,phase,lane,seq,started,offset: started-exec.scenario.startTime,
    ms:elapsed,status:r.status,echo:ok,retry_after:r.headers['Retry-After'] || ''}));
}
export function handleSummary(data) {
  return { 'k6.json':JSON.stringify(data.metrics,null,2) };
}
