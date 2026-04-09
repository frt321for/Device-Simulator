import mqtt from 'mqtt';

console.log('=== Stage 11 验收: 规则引擎(控制规则) ===\n');

// Helper functions
const api = (path: string, opts?: RequestInit) =>
  fetch(`http://localhost:3001${path}`, opts).then(r => r.json());

const stop = () => api('/api/runtime/devices/temp-001/stop', { method: 'POST' }).catch(() => {});
const stop2 = () => api('/api/runtime/devices/temp-002/stop', { method: 'POST' }).catch(() => {});

async function run() {
  // Clean up
  try { await stop(); } catch {}
  try { await stop2(); } catch {}
  await new Promise(r => setTimeout(r, 500));

  // 1. Create rule: temp-001 temperature >= 30 -> temp-002 power=true
  console.log('1. 创建控制规则: temp-001 temp>=30 -> temp-002 power=true');
  const rule = await api('/api/rules', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: '温度触发风扇',
      ruleType: 'control',
      sourceDeviceId: 'temp-001',
      targetDeviceId: 'temp-002',
      condition: { field: 'temperature', operator: 'gte', value: 30 },
      action: { command: { power: true } },
      cooldownMs: 10000,
    })
  });
  console.log('   Rule created:', rule);

  // Set temp-001 strategy to fixed high temp
  await api('/api/runtime/devices/temp-001/strategy', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      propName: 'temperature',
      config: { type: 'fixed', value: 35 }
    })
  });
  console.log('   temp-001 strategy set to fixed temp=35\n');

  // Start both devices
  console.log('2. 启动两个设备...');
  console.log('   temp-001:', await api('/api/runtime/devices/temp-001/start', { method: 'POST' }));
  console.log('   temp-002:', await api('/api/runtime/devices/temp-002/start', { method: 'POST' }));

  // Set both to auto mode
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
  console.log('   Both set to auto mode\n');

  // Subscribe to temp-002 to see if it receives the command
  const client = mqtt.connect('mqtt://127.0.0.1:1883');
  let ruleFired = false;
  let msgCount = 0;

  client.on('connect', () => {
    client.subscribe('device/temp-002/command');
    client.subscribe('device/temp-002/telemetry');
    client.subscribe('device/temp-001/telemetry');
    console.log('3. 等待规则触发 (temp-001 temp=35 >= 30 应触发 temp-002 power=true)...\n');
  });

  client.on('message', (topic, msg) => {
    const data = JSON.parse(msg.toString());
    msgCount++;
    console.log(`  [${topic}] power=${data.power ?? 'N/A'}, temp=${data.temperature ?? 'N/A'}`);

    if (topic.includes('command') && data.power === true) {
      ruleFired = true;
      console.log('\n4. ✅ 规则命中！temp-002 收到 power=true 命令');
    }
  });

  // Periodically check logs for rule events
  const checkLogs = async () => {
    const triggeredLogs = await fetch('http://localhost:3001/api/logs?eventType=rule_triggered')
      .then(r => r.json());
    if (triggeredLogs.total > 0) {
      ruleFired = true;
      console.log('\n4. ✅ 规则命中！日志中找到 rule_triggered 事件');
      console.log('   事件数:', triggeredLogs.total);
      console.log('   最新:', JSON.stringify(triggeredLogs.entries[0]).slice(0, 150));
    }

    const suppressedLogs = await fetch('http://localhost:3001/api/logs?eventType=rule_suppressed')
      .then(r => r.json());
    if (suppressedLogs.total > 0) {
      console.log('\n5. ✅ 冷却时间生效: 发现', suppressedLogs.total, '条 rule_suppressed 日志');
    }

    console.log('\n✅ Stage 11 验收完成');
    await stop();
    await stop2();
    client.end();
    process.exit(ruleFired ? 0 : 1);
  };

  setTimeout(checkLogs, 15000);
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
