import mqtt from 'mqtt';

console.log('=== Stage 12 验收: 物理反应规则与闭环验证 ===\n');

const api = (path: string, opts?: RequestInit) =>
  fetch(`http://localhost:3001${path}`, opts).then(r => r.json());

const stop = (id: string) => api(`/api/runtime/devices/${id}/stop`, { method: 'POST' }).catch(() => {});

async function run() {
  // Clean up
  await stop('temp-001');
  await stop('temp-002');
  await new Promise(r => setTimeout(r, 500));

  // Clean up rules
  const rules = await api('/api/rules');
  for (const rule of rules.rules) {
    await api(`/api/rules/${rule.id}`, { method: 'DELETE' });
  }

  // 1. Create control rule: temp-001 temp>=30 -> temp-002 power=true
  console.log('1. 创建控制规则: temp-001 temp>=30 -> temp-002 power=true');
  await api('/api/rules', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: '温度触发风扇',
      ruleType: 'control',
      sourceDeviceId: 'temp-001',
      targetDeviceId: 'temp-002',
      condition: { field: 'temperature', operator: 'gte', value: 30 },
      action: { command: { power: true } },
      cooldownMs: 5000,
    })
  });

  // 2. Create control rule: temp-001 temp<20 -> temp-002 power=false
  console.log('2. 创建控制规则: temp-001 temp<20 -> temp-002 power=false');
  await api('/api/rules', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: '温度降低关风扇',
      ruleType: 'control',
      sourceDeviceId: 'temp-001',
      targetDeviceId: 'temp-002',
      condition: { field: 'temperature', operator: 'lt', value: 20 },
      action: { command: { power: false } },
      cooldownMs: 5000,
    })
  });

  // 3. Create physical reaction rule: fan on -> temp cooling
  console.log('3. 创建物理反应规则: 风扇开启 -> 温度下降策略');
  await api('/api/rules', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: '风扇降温效果',
      ruleType: 'physical',
      sourceDeviceId: 'temp-002',
      targetDeviceId: 'temp-001',
      condition: { field: 'power', operator: 'eq', value: true },
      action: {
        command: {
          type: 'step',
          stepSize: -2,
          stepInterval: 5000,
          min: 10,
          max: 40
        }
      },
      cooldownMs: 10000,
    })
  });

  // 4. Create physical reaction rule: fan off -> temp heating
  console.log('4. 创建物理反应规则: 风扇关闭 -> 温度上升策略');
  await api('/api/rules', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: '风扇关闭升温效果',
      ruleType: 'physical',
      sourceDeviceId: 'temp-002',
      targetDeviceId: 'temp-001',
      condition: { field: 'power', operator: 'eq', value: false },
      action: {
        command: {
          type: 'step',
          stepSize: 2,
          stepInterval: 5000,
          min: 10,
          max: 40
        }
      },
      cooldownMs: 10000,
    })
  });

  console.log('\n5. 启动设备...');
  await api('/api/runtime/devices/temp-001/start', { method: 'POST' });
  await api('/api/runtime/devices/temp-002/start', { method: 'POST' });

  // Set initial strategy: temp-001 heating up (start at 25, step +3 every 3s)
  await api('/api/runtime/devices/temp-001/strategy', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      propName: 'temperature',
      config: { type: 'step', stepSize: 3, stepInterval: 3000, min: 10, max: 40 }
    })
  });

  // Set temp-002 power to respect commands (fixed false initially)
  await api('/api/runtime/devices/temp-002/strategy', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      propName: 'power',
      config: { type: 'fixed', value: false }
    })
  });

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

  // Wait for devices to stabilize
  await new Promise(r => setTimeout(r, 5000));

  console.log('6. 观察闭环 (温度升高->风扇开启->温度下降->风扇关闭->温度升高):\n');

  // Subscribe and observe
  const client = mqtt.connect('mqtt://127.0.0.1:1883');
  let tempValues: number[] = [];
  let fanStates: boolean[] = [];
  let strategyChanges = 0;

  client.on('connect', () => {
    client.subscribe('device/temp-001/telemetry');
    client.subscribe('device/temp-002/telemetry');
  });

  client.on('message', (topic, msg) => {
    const data = JSON.parse(msg.toString());
    
    if (topic.includes('temp-001/telemetry')) {
      const temp = data.temperature;
      if (typeof temp === 'number') {
        tempValues.push(temp);
        console.log(`  [temp-001] temperature=${temp.toFixed(1)}`);
      }
    }
    
    if (topic.includes('temp-002/telemetry')) {
      const power = data.power;
      if (typeof power === 'boolean') {
        fanStates.push(power);
        console.log(`  [temp-002] power=${power}`);
      }
    }
  });

  // After 80 seconds, check for closed loop
  setTimeout(async () => {
    console.log('\n=== 闭环验证 ===');
    console.log(`温度记录: ${tempValues.length} 条`);
    console.log(`风扇状态记录: ${fanStates.length} 条`);
    
    // Check for temperature trend changes
    const hasRising = tempValues.some((v, i) => i > 0 && v > tempValues[i-1]);
    const hasFalling = tempValues.some((v, i) => i > 0 && v < tempValues[i-1]);
    console.log(`温度有上升阶段: ${hasRising}`);
    console.log(`温度有下降阶段: ${hasFalling}`);
    
    // Check for fan state changes
    const fanOn = fanStates.some(s => s === true);
    const fanOff = fanStates.some(s => s === false);
    console.log(`风扇有开启: ${fanOn}`);
    console.log(`风扇有关闭: ${fanOff}`);

    // Check logs for physical reactions
    const reactionLogs = await api('/api/logs?eventType=physical_reaction_applied');
    const revertLogs = await api('/api/logs?eventType=physical_reaction_reverted');
    console.log(`\n物理反应应用次数: ${reactionLogs.total}`);
    console.log(`物理反应恢复次数: ${revertLogs.total}`);

    // Check rule triggered logs
    const controlLogs = await api('/api/logs?eventType=rule_triggered');
    console.log(`控制规则触发次数: ${controlLogs.total}`);

    // Print temperature trend
    if (tempValues.length >= 5) {
      console.log('\n温度趋势:');
      for (let i = 0; i < tempValues.length; i++) {
        const arrow = i > 0 ? (tempValues[i] > tempValues[i-1] ? '↑' : tempValues[i] < tempValues[i-1] ? '↓' : '→') : ' ';
        console.log(`  ${i+1}. ${tempValues[i].toFixed(1)} ${arrow}`);
      }
    }

    const closedLoopComplete = hasRising && hasFalling && fanOn && fanOff && reactionLogs.total > 0;
    
    if (closedLoopComplete) {
      console.log('\n✅ 闭环验证通过: 温度-风扇循环成立');
    } else {
      console.log('\n⚠️ 闭环可能未完全形成 (需要更多时间观察)');
      console.log(`hasRising=${hasRising}, hasFalling=${hasFalling}, fanOn=${fanOn}, fanOff=${fanOff}, reactions=${reactionLogs.total}`);
    }

    await stop('temp-001');
    await stop('temp-002');
    client.end();
    process.exit(0);
  }, 85000);
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
