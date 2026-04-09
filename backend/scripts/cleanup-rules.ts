import Database from 'better-sqlite3';

const db = new Database('./data/iot-simulator.db');
db.prepare('DELETE FROM rule_definitions').run();
console.log('Cleaned up rules');
db.close();
