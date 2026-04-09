import Database from 'better-sqlite3';

const db = new Database('./data/iot-simulator.db');

// Update template #3 to have both temperature and power properties
const schema = JSON.stringify([
  { name: 'temperature', type: 'number', defaultValue: 25, allowCommandOverride: true },
  { name: 'power', type: 'boolean', defaultValue: false, allowCommandOverride: true }
]);

db.prepare("UPDATE device_templates SET property_schema_json = ? WHERE id = 3").run(schema);

const result = db.prepare("SELECT name, property_schema_json FROM device_templates WHERE id = 3").get() as any;
console.log(`模板 #3: ${result.name}`);
console.log('属性:', result.property_schema_json);

db.close();
console.log('✅ 模板已更新');
