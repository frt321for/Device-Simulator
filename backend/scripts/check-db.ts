import Database from 'better-sqlite3';

const db = new Database('./data/iot-simulator.db', { readonly: true });

console.log('=== 当前模板属性 ===\n');

const templates = db.prepare('SELECT id, name, device_type, property_schema_json FROM device_templates').all() as any[];
templates.forEach(t => {
  console.log(`模板 #${t.id}: ${t.name} (${t.device_type})`);
  console.log('  属性:', t.property_schema_json);
  console.log('');
});

const instances = db.prepare('SELECT id, device_id, template_id, enabled, current_mode, current_status FROM device_instances').all() as any[];
console.log('=== 当前实例 ===\n');
instances.forEach(i => {
  console.log(`实例 #${i.id}: ${i.device_id} (template=${i.template_id}, enabled=${i.enabled}, status=${i.current_status})`);
});

db.close();
