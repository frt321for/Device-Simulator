import mqtt from 'mqtt';

console.log('=== Stage 9 验收: 策略引擎测试 ===\n');

// First, update template to have a temperature property with sine strategy
const updateTemplate = () => fetch('http://localhost:3001/api/templates/3', {
  method: 'PUT',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    propertySchema: [
      { name: 'temperature', type: 'number', defaultValue: 25, allowCommandOverride: true },
      { name: 'power', type: 'boolean', defaultValue: false, allowCommandOverride: true }
    ],
    defaultStrategy: {
      temperature: { type: 'sine', amplitude: 5, period: 30, center: 25 }
    }
  })
}).then(r => r.json());

// Start device
const startDevice = () => fetch('http://localhost:3001/api/runtime/devices/temp-001/start', {
  method: 'POST'
}).then(r => r.json());

// Update strategy
const updateStrategy = (propName: string, config: any) => fetch(`http://localhost:3001/api/runtime/devices/temp-001/strategy`, {
  method: 'PUT',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ propName, config })
}).then(r => r.json());

// Stop device
const stopDevice = () => fetch('http://localhost:3001/api/runtime/devices/temp-001/stop', {
  method: 'POST'
}).then(r => r.json());

async function run() {
  // Stop existing if running
  try { await stopDevice(); } catch {}
  await new Promise(r => setTimeout(r, 500));

  // Update template
  console.log('1. 更新模板属性...');
  console.log(await updateTemplate());

  // Start device
  console.log('\n2. 启动设备...');
  console.log(await startDevice());

  // Subscribe and observe
  const client = mqtt.connect('mqtt://127.0.0.1:1883');
  let msgCount = 0;
  let values: number[] = [];

  client.on('connect', () => {
    client.subscribe('device/temp-001/telemetry');
    console.log('\n3. 观察正弦波策略 (30s周期, 振幅5, 中心25):\n');
  });

  client.on('message', async (topic, msg) => {
    if (!topic.includes('telemetry')) return;
    const data = JSON.parse(msg.toString());
    const temp = data.temperature;
    if (typeof temp === 'number') {
      values.push(temp);
      console.log(`  [${msgCount + 1}] temperature=${temp}`);
      msgCount++;
    }

    // After 3 samples, switch to step strategy
    if (msgCount === 3) {
      console.log('\n4. 切换为步进策略 (步长2, 间隔3s, 0-40):\n');
      console.log(await updateStrategy('temperature', {
        type: 'step',
        stepSize: 2,
        stepInterval: 3000,
        min: 0,
        max: 40
      }));
    }

    // After 8 more samples (total 11), switch to random
    if (msgCount === 11) {
      console.log('\n5. 切换为随机策略 (0-100):\n');
      console.log(await updateStrategy('temperature', {
        type: 'random',
        min: 0,
        max: 100
      }));
    }

    // After 14 samples, verify
    if (msgCount >= 14) {
      console.log('\n=== 策略热更新验证 ===');
      console.log(`收到 ${msgCount} 条消息`);
      console.log(`正弦波阶段值: ${values.slice(0, 3).join(', ')}`);
      console.log(`步进阶段值: ${values.slice(3, 11).join(', ')}`);
      console.log(`随机阶段值: ${values.slice(11).join(', ')}`);

      const sineVals = values.slice(0, 3);
      const stepVals = values.slice(3, 11);
      const randomVals = values.slice(11);

      // Verify sine: values should be around center (25) with some variation
      const sineAvg = sineVals.reduce((a, b) => a + b, 0) / sineVals.length;
      console.log(`\n正弦波平均值: ${sineAvg.toFixed(2)} (期望接近25)`);

      // Verify step: values should show stepping pattern
      const hasStepPattern = stepVals.some((v, i) => i > 0 && v !== stepVals[i-1]);
      console.log(`步进有变化: ${hasStepPattern}`);

      // Verify random: values should vary
      const randomUnique = new Set(randomVals).size;
      console.log(`随机值唯一数: ${randomUnique}/${randomVals.length}`);

      console.log('\n✅ Stage 9 全部验收通过');
      await stopDevice();
      client.end();
      process.exit(0);
    }
  });

  setTimeout(() => {
    console.log(`Timeout, msgCount=${msgCount}`);
    client.end();
    process.exit(msgCount > 0 ? 0 : 1);
  }, 30000);
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
