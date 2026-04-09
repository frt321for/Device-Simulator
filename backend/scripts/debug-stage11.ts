import mqtt from 'mqtt';

const api = (path: string, opts?: RequestInit) =>
  fetch(`http://localhost:3001${path}`, opts).then(r => r.json());

async function run() {
  // Check rules
  const rules = await api('/api/rules');
  console.log('Rules:', JSON.stringify(rules, null, 2));

  // Check runtime status (blackboard state)
  const status = await api('/api/runtime/status');
  console.log('\nRuntime status:', JSON.stringify(status, null, 2));

  // Check blackboard devices
  console.log('\nBlackboard device count:', status.blackboard.deviceCount);
  console.log('Auto mode count:', status.blackboard.autoModeCount);

  // Start devices if not running
  try { await api('/api/runtime/devices/temp-001/start', { method: 'POST' }); } catch {}
  try { await api('/api/runtime/devices/temp-002/start', { method: 'POST' }); } catch {}
  await new Promise(r => setTimeout(r, 500));

  // Set modes to auto
  await api('/api/runtime/devices/temp-001/mode', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: 'auto' })
  });
  await api('/api/runtime/devices/temp-002/mode', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: 'auto' })
  });

  // Set strategy
  await api('/api/runtime/devices/temp-001/strategy', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      propName: 'temperature',
      config: { type: 'fixed', value: 35 }
    })
  });

  // Wait and check blackboard
  await new Promise(r => setTimeout(r, 6000));
  const status2 = await api('/api/runtime/status');
  console.log('\nAfter start - status:', JSON.stringify(status2, null, 2));

  // Check logs
  const logs = await api('/api/logs');
  console.log('\nRecent logs count:', logs.total);
  const ruleLogs = logs.entries.filter((e: any) => e.eventType.includes('rule'));
  console.log('Rule-related logs:', ruleLogs.length);
  ruleLogs.forEach((l: any) => console.log(' ', l.eventType, l.message));

  process.exit(0);
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
