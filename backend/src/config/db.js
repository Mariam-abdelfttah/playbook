const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const dbDir = path.join(__dirname, '..', '..', 'db');
const db = new Database(process.env.DB_FILE || path.join(dbDir, 'playbook.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Create tables (safe to run every start).
db.exec(fs.readFileSync(path.join(dbDir, 'schema.sql'), 'utf8'));

// Seed venues once, only when the table is empty.
const { n } = db.prepare('SELECT COUNT(*) AS n FROM venues').get();
if (n === 0) {
  const seed = JSON.parse(fs.readFileSync(path.join(dbDir, 'seed', 'venues.json'), 'utf8'));
  const insert = db.prepare(`
    INSERT INTO venues (id, name, type, city, price, rating, capacity, icon, color, description)
    VALUES (@id, @name, @type, @city, @price, @rating, @capacity, @icon, @color, @desc)`);
  db.transaction(rows => rows.forEach(r => insert.run(r)))(seed);
  console.log(`Seeded ${seed.length} venues`);
}

module.exports = db;
