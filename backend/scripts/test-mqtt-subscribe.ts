import mqtt from 'mqtt';

const client = mqtt.connect('mqtt://127.0.0.1:1883');

client.on('connect', () => {
  console.log('MQTT connected, subscribing to temp-001 topics...');
  client.subscribe('device/temp-001/telemetry');
  client.subscribe('device/temp-001/heartbeat');
});

let msgCount = 0;
client.on('message', (topic, msg) => {
  msgCount++;
  console.log(`[${topic}] ${msg.toString()}`);
  if (msgCount >= 3) {
    console.log(`\n✅ Received ${msgCount} messages - MQTT device runtime working`);
    client.end();
    process.exit(0);
  }
});

setTimeout(() => {
  console.log(`⏱️ Timeout after 12s, received ${msgCount} messages`);
  client.end();
  process.exit(msgCount > 0 ? 0 : 1);
}, 12000);
