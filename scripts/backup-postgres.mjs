import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const BACKUP_DIR = path.join(ROOT, 'backups');

const CRITICAL_TABLES = [
  'roles',
  'users',
  'equipment_categories',
  'equipment',
  'bookings',
  'rental_orders',
  'invoices',
  'payments'
];

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const out = {};
  for (const rawLine of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

function serializeValue(val) {
  if (Buffer.isBuffer(val)) {
    return { __type: 'bytea_base64', data: val.toString('base64') };
  }
  if (val instanceof Date) {
    return val.toISOString();
  }
  return val;
}

function verifyBackupFile(targetPath) {
  const fullPath = path.isAbsolute(targetPath) ? targetPath : path.resolve(process.cwd(), targetPath);
  if (!fs.existsSync(fullPath)) {
    console.error(`ERROR: Berkas backup tidak ditemukan: ${fullPath}`);
    process.exit(1);
  }
  const raw = fs.readFileSync(fullPath, 'utf8');
  const parsed = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object' || !parsed.tables || !parsed.sha256) {
    console.error('ERROR: Struktur berkas backup tidak valid.');
    process.exit(1);
  }
  const payloadStr = JSON.stringify({ meta: parsed.meta, tables: parsed.tables });
  const computed = crypto.createHash('sha256').update(payloadStr, 'utf8').digest('hex');
  if (computed !== parsed.sha256) {
    console.error(`ERROR: Checksum SHA-256 tidak cocok (expected ${parsed.sha256}, got ${computed}).`);
    process.exit(1);
  }
  const missing = CRITICAL_TABLES.filter((t) => !Array.isArray(parsed.tables[t]));
  if (missing.length > 0) {
    console.error(`ERROR: Tabel kritis hilang di backup: ${missing.join(', ')}`);
    process.exit(1);
  }
  const counts = Object.fromEntries(Object.entries(parsed.tables).map(([k, v]) => [k, v.length]));
  console.log('[PASS] Backup terverifikasi utuh.');
  console.log('File:', fullPath);
  console.log('CreatedAt:', parsed.meta?.createdAt);
  console.log('SHA-256:', parsed.sha256);
  console.log('Tables:', Object.keys(parsed.tables).length);
  console.log('RowCounts:', JSON.stringify(counts));
}

async function createBackup() {
  const localEnv = {
    ...loadEnvFile(path.join(ROOT, '.env')),
    ...loadEnvFile(path.join(ROOT, '.env.local'))
  };
  const connectionString =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    localEnv.DATABASE_URL ||
    localEnv.POSTGRES_URL ||
    '';
  if (!connectionString) {
    console.error('ERROR: DATABASE_URL / POSTGRES_URL tidak ditemukan di env atau .env.local.');
    process.exit(1);
  }

  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const pool = new pg.Pool({
    connectionString,
    ssl: { rejectUnauthorized: false },
    max: 1
  });
  const client = await pool.connect();
  try {
    const tblRes = await client.query(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename ASC`
    );
    const tables = {};
    for (const row of tblRes.rows) {
      const name = String(row.tablename);
      if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(name)) continue;
      const dataRes = await client.query(`SELECT * FROM "${name}"`);
      tables[name] = dataRes.rows.map((rec) => {
        const clean = {};
        for (const [k, v] of Object.entries(rec)) {
          clean[k] = serializeValue(v);
        }
        return clean;
      });
    }
    const createdAt = new Date().toISOString();
    const stamp = createdAt.replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
    const meta = {
      app: 'DhanisPro',
      engine: 'postgresql',
      createdAt,
      tableCount: Object.keys(tables).length
    };
    const payloadStr = JSON.stringify({ meta, tables });
    const sha256 = crypto.createHash('sha256').update(payloadStr, 'utf8').digest('hex');
    const outPath = path.join(BACKUP_DIR, `neon-backup-${stamp}.json`);
    fs.writeFileSync(outPath, JSON.stringify({ meta, sha256, tables }, null, 2), 'utf8');
    const sizeKb = (fs.statSync(outPath).size / 1024).toFixed(1);
    console.log(`[OK] Backup Neon Postgres tersimpan: ${outPath} (${sizeKb} KB, ${meta.tableCount} tabel)`);
    console.log(`SHA-256: ${sha256}`);
  } finally {
    client.release();
    await pool.end();
  }
}

const args = process.argv.slice(2);
if (args[0] === '--verify') {
  if (!args[1]) {
    console.error('Usage: node scripts/backup-postgres.mjs --verify <path-to-backup.json>');
    process.exit(1);
  }
  verifyBackupFile(args[1]);
} else {
  createBackup().catch((err) => {
    console.error('[FAIL] Backup Neon Postgres gagal:', err.message);
    process.exit(1);
  });
}
