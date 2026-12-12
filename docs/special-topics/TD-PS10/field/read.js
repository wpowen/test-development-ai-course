import http from 'k6/http';
import { check } from 'k6';
const url = __ENV.PS10_READ_URL;
if (!url) throw new Error('请先设置 PS10_READ_URL');
export const options = {
  scenarios: { read: {
    executor: 'constant-arrival-rate', rate: 2, timeUnit: '1s',
    duration: '4990ms', preAllocatedVUs: 4, gracefulStop: '2s',
  }},
  thresholds: { checks: ['rate==1'], dropped_iterations: ['count==0'],
                http_reqs: ['count==10'] },
};
export default function () {
  const r = http.get(url, {timeout: '1s', redirects: 0});
  check(r, { correct: x => x.status === 200 && x.body === 'ready' });
}
