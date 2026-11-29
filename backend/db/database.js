import { Sequelize } from 'sequelize';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = process.env.DB_PATH || path.join(__dirname, '..', 'app.sqlite');
const schemaPath = path.join(__dirname, 'schema.sql');

export const sequelize = new Sequelize({
  dialect: 'sqlite',
  storage: dbPath,
  logging: false,
});

export async function initDatabase() {
  await sequelize.authenticate();
  await sequelize.query('PRAGMA foreign_keys = ON;');
  await sequelize.query('PRAGMA journal_mode = WAL;');

  // Creează tabelele și indexurile definite în modelele Sequelize
  await sequelize.sync();

  // Aplică triggerele de imutabilitate pentru audit_logs din schema.sql (pachet AUD)
  if (fs.existsSync(schemaPath)) {
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');
    const triggerBlocks = schemaSql.match(/CREATE TRIGGER[\s\S]*?END;/gi) || [];

    for (const triggerSql of triggerBlocks) {
      await sequelize.query(triggerSql);
    }
  }
}