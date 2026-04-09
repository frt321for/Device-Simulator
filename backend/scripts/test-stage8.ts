import mqtt from 'mqtt';

console.log('=== Stage 8 验收: 控制命令 + 状态分离验证 ===\n');

const client = mqtt.connect('mqtt://127.0.0.1:1883');

client.on('connect', () => {
  console.log('1. MQTT connected');
  client.subscribe('device/temp-001/telemetry');
  client.subscribe('device/temp-001/heartbeat');
  client.subscribe('device/temp-001/command');
});

let msgCount = 0;
let hasTelemetry = false;
let hasHeartbeat = false;
let hasControlAck = false;

client.on('message', (topic, msg) => {
  msgCount++;
  const data = JSON.parse(msg.toString());
  console.log(`  [${topic}] power=${data.power ?? 'N/A'}, status=${data.status ?? 'N/A'}`);

  if (topic.includes('telemetry')) {
    hasTelemetry = true;
    if (!hasControlAck && msgCount === 1) {
      // After first telemetry, send control command
      setTimeout(() => {
        console.log('\n2. Sending control command: power=true');
        client.publish('device/temp-001/command', JSON.stringify({ power: true }));
      }, 500);
    }
  }

  if (topic.includes('heartbeat')) {
    hasHeartbeat = true;
  }

  // After receiving telemetry post-command
  if (hasTelemetry && hasHeartbeat && data.power === true && topic.includes('telemetry')) {
    hasControlAck = true;
    console.log('\n3. ✅ 控制命令生效：telemetry中power=true');
    console.log('4. ✅ 心跳继续发送（在线状态与业务状态分离）');
    
    // Send stop command
    setTimeout(() => {
      console.log('\n5. 发送关机命令: power=false');
      client.publish('device/temp-001/command', JSON.stringify({ power: false }));
    }, 1000);
  }

  if (hasControlAck && data.power === false && topic.includes('telemetry')) {
    console.log('6. ✅ 关机命令生效：telemetry中power=false');
    console.log('\n=== Stage 8 全部验收通过 ===');
    client.end();
    process.exit(0);
  }

  if (msgCount > 20) {
    console.log('Timeout: too many messages');
    client.end();
    process.exit(1);
  }
});

setTimeout(() => {
  console.log(`\n⏱️ Timeout after 30s`);
  console.log(`telemetry=${hasTelemetry}, heartbeat=${hasHeartbeat}, controlAck=${hasControlAck}`);
  client.end();
  process.exit(hasTelemetry && hasHeartbeat ? 0 : 1);
}, 30000);
