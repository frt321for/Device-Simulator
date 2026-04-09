import mqtt from 'mqtt';

console.log('=== Stage 8 调试: 控制命令测试 ===\n');

const client = mqtt.connect('mqtt://127.0.0.1:1883');
let step = 0;

client.on('connect', () => {
  console.log('MQTT connected');
  client.subscribe('device/temp-001/telemetry');
  client.subscribe('device/temp-001/heartbeat');
  client.subscribe('device/temp-001/command');
  console.log('Subscribed to all topics\n');
});

client.on('message', (topic, msg) => {
  const data = JSON.parse(msg.toString());
  console.log(`[${new Date().toISOString().split('T')[1].slice(0, 12)}] ${topic}`);
  console.log(`  ${JSON.stringify(data)}\n`);

  if (topic.includes('telemetry')) {
    step++;
    if (step === 2) {
      console.log('>>> Sending control command: { "power": true }');
      client.publish('device/temp-001/command', JSON.stringify({ power: true }), (err) => {
        if (err) console.log('Publish error:', err.message);
        else console.log('>>> Command published\n');
      });
    }
    if (step === 6) {
      console.log('>>> Sending control command: { "power": false }');
      client.publish('device/temp-001/command', JSON.stringify({ power: false }), (err) => {
        if (err) console.log('Publish error:', err.message);
        else console.log('>>> Command published\n');
      });
    }
    if (step >= 10) {
      console.log('=== Test complete ===');
      client.end();
      process.exit(0);
    }
  }
});

setTimeout(() => {
  console.log(`Timeout after 25s, step=${step}`);
  client.end();
  process.exit(step > 0 ? 0 : 1);
}, 25000);
