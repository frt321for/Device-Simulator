import Database from 'better-sqlite3';

const db = new Database('./data/iot-simulator.db');

console.log('=== 为风扇模板添加 power 属性 ===\n');

const powerSchema = JSON.stringify([
  { name: 'power', type: 'boolean', defaultValue: false, allowCommandOverride: true }
]);

db.prepare("UPDATE device_templates SET property_schema_json = ? WHERE id = 3").run(powerSchema);

const result = db.prepare("SELECT name, property_schema_json FROM device_templates WHERE id = 3").get() as any;
console.log(`模板 #3: ${result.name}`);
console.log('属性:', result.property_schema_json);

console.log('\n✅ 模板已更新');
db.close();
