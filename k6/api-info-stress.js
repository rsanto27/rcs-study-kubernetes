// Stress test for GET /api/info of the nginx study app.
//
// Run through docker compose (see compose.yaml). The target comes from the
// TARGET_URL environment variable, which defaults to the local port-forward
// of app-test-service.

import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  // Ramp up the number of virtual users (VUs), hold, then ramp down.
  stages: [
    { duration: '30s', target: 20 },  // warm up
    { duration: '1m', target: 100 },  // stress: hold a high load
    { duration: '30s', target: 0 },   // cool down
  ],
  // The test fails (exit code 99) if these limits are broken.
  thresholds: {
    http_req_failed: ['rate<0.01'],     // less than 1% of requests may fail
    http_req_duration: ['p(95)<500'],   // 95% of requests answer in under 500 ms
  },
};

const BASE_URL = __ENV.TARGET_URL || 'http://localhost:8081';

export default function () {
  const res = http.get(`${BASE_URL}/api/info`);

  check(res, {
    'status is 200': (r) => r.status === 200,
    'body names the app': (r) => r.body.includes('nginx-study-app'),
  });

  sleep(0.1);
}
