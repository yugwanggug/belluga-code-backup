import { randomBytes as _codeBackupRandomBytes } from "node:crypto";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "@shared/schema";
import { eq } from "drizzle-orm";
import { databasePoolConfig } from "./database-config";

const { Pool } = pg;

console.log("Initializing database connection...");

export const pool = new Pool(databasePoolConfig);

pool.on('error', (err) => {
  console.error('Unexpected database pool error:', err.message);
});

pool.on('connect', () => {
  console.log('Database pool connected');
});

export const db = drizzle(pool, { schema });

function requireAdminSecret(name: "ADMIN_USERNAME" | "ADMIN_PASSWORD"): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Missing required secret ${name}. Set ${name} in Replit Secrets before starting the server.`,
    );
  }
  return value;
}

// Admin credentials must never fall back to credentials embedded in the source.
// Loading them during startup makes a missing production secret fail explicitly.
export const ADMIN_CREDENTIALS = {
  username: requireAdminSecret("ADMIN_USERNAME"),
  password: requireAdminSecret("ADMIN_PASSWORD"),
} as const;

export async function testConnection(): Promise<boolean> {
  const maxRetries = 5;
  const baseDelay = 2000;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      console.log(`Testing database connection (attempt ${attempt}/${maxRetries})...`);
      const client = await pool.connect();
      const result = await client.query('SELECT NOW() as time');
      client.release();
      console.log('Database connection test successful at:', result.rows[0]?.time);
      return true;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error(`Database connection attempt ${attempt} failed:`, errorMessage);
      
      if (attempt < maxRetries) {
        const delay = baseDelay * Math.pow(2, attempt - 1);
        console.log(`Retrying in ${delay}ms...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }
  
  console.error('All database connection attempts failed');
  return false;
}

export async function initializeDatabase(): Promise<void> {
  try {
    console.log('Initializing database schema...');
    const client = await pool.connect();
    
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        username TEXT NOT NULL UNIQUE,
        password TEXT NOT NULL,
        name TEXT,
        phone TEXT,
        bank_name TEXT,
        account_holder TEXT,
        account_number TEXT,
        balance DECIMAL(20, 0) NOT NULL DEFAULT '0',
        total_deposit DECIMAL(20, 0) NOT NULL DEFAULT '0',
        total_withdrawal DECIMAL(20, 0) NOT NULL DEFAULT '0',
        total_bet DECIMAL(20, 0) NOT NULL DEFAULT '0',
        total_win DECIMAL(20, 0) NOT NULL DEFAULT '0',
        role TEXT NOT NULL DEFAULT 'user',
        grade TEXT NOT NULL DEFAULT '브론즈',
        is_active BOOLEAN NOT NULL DEFAULT true,
        last_login_at TIMESTAMP,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `);

    // Add grade column to existing tables if not exists
    await client.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS grade TEXT NOT NULL DEFAULT '브론즈'
    `).catch(() => {});
    console.log('Users table ready');

    await client.query(`
      CREATE TABLE IF NOT EXISTS bets (
        id SERIAL PRIMARY KEY,
        user_id VARCHAR NOT NULL REFERENCES users(id),
        symbol TEXT NOT NULL,
        direction TEXT NOT NULL,
        amount DECIMAL(20, 8) NOT NULL,
        duration INTEGER NOT NULL,
        strike_price DECIMAL(20, 8) NOT NULL,
        close_price DECIMAL(20, 8),
        payout DECIMAL(20, 8),
        multiplier DECIMAL(5, 2) NOT NULL DEFAULT '1.95',
        outcome TEXT NOT NULL DEFAULT 'pending',
        expires_at TIMESTAMP NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        settled_at TIMESTAMP
      )
    `);
    console.log('Bets table ready');

    try {
      await client.query(`DROP INDEX IF EXISTS idx_bets_user_round`);
    } catch (e) {
    }

    await client.query(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `);
    console.log('Settings table ready');

    await client.query(`
      CREATE TABLE IF NOT EXISTS messages (
        id SERIAL PRIMARY KEY,
        sender_id VARCHAR NOT NULL REFERENCES users(id),
        receiver_id VARCHAR NOT NULL REFERENCES users(id),
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        is_read BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `);
    console.log('Messages table ready');

    await client.query(`
      CREATE TABLE IF NOT EXISTS affiliates (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        username TEXT NOT NULL UNIQUE,
        password TEXT NOT NULL,
        display_name TEXT NOT NULL,
        phone TEXT,
        referral_code TEXT NOT NULL UNIQUE,
        commission_rate DECIMAL(5, 2) NOT NULL DEFAULT '5.00',
        total_commission DECIMAL(20, 0) NOT NULL DEFAULT '0',
        pending_commission DECIMAL(20, 0) NOT NULL DEFAULT '0',
        is_active BOOLEAN NOT NULL DEFAULT true,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `);
    console.log('Affiliates table ready');

    await client.query(`
      CREATE TABLE IF NOT EXISTS affiliate_settlements (
        id SERIAL PRIMARY KEY,
        affiliate_id VARCHAR NOT NULL,
        amount DECIMAL(20, 0) NOT NULL,
        memo TEXT,
        settled_by VARCHAR NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `);
    console.log('Affiliate settlements table ready');

    await client.query(`
      CREATE TABLE IF NOT EXISTS login_history (
        id SERIAL PRIMARY KEY,
        user_id VARCHAR NOT NULL REFERENCES users(id),
        username TEXT NOT NULL,
        ip TEXT NOT NULL,
        user_agent TEXT,
        login_at TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `);
    console.log('Login history table ready');

    await client.query(`
      CREATE TABLE IF NOT EXISTS forex_candles (
        id SERIAL PRIMARY KEY,
        symbol TEXT NOT NULL,
        duration INTEGER NOT NULL,
        time INTEGER NOT NULL,
        open DECIMAL(15, 6) NOT NULL,
        high DECIMAL(15, 6) NOT NULL,
        low DECIMAL(15, 6) NOT NULL,
        close DECIMAL(15, 6) NOT NULL,
        UNIQUE(symbol, duration, time)
      )
    `);
    console.log('Forex candles table ready');

    await client.query(`
      CREATE TABLE IF NOT EXISTS user_sessions (
        sid VARCHAR NOT NULL COLLATE "default",
        sess JSON NOT NULL,
        expire TIMESTAMP(6) NOT NULL,
        CONSTRAINT "user_sessions_pkey" PRIMARY KEY (sid) NOT DEFERRABLE INITIALLY IMMEDIATE
      )
    `);
    await client.query(`
      CREATE INDEX IF NOT EXISTS "IDX_user_sessions_expire" ON user_sessions (expire)
    `);
    console.log('Session table ready');

    // Inquiries table (1:1 문의)
    await client.query(`
      CREATE TABLE IF NOT EXISTS inquiries (
        id SERIAL PRIMARY KEY,
        user_id VARCHAR NOT NULL REFERENCES users(id),
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        reply TEXT,
        status TEXT NOT NULL DEFAULT 'pending',
        replied_by VARCHAR,
        replied_at TIMESTAMP,
        is_reply_read BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMP DEFAULT NOW() NOT NULL
      )
    `);
    console.log('Inquiries table ready');

    // Round results table (라운드 결과 캔들)
    await client.query(`
      CREATE TABLE IF NOT EXISTS round_results (
        id SERIAL PRIMARY KEY,
        symbol TEXT NOT NULL,
        duration INTEGER NOT NULL,
        round_number INTEGER NOT NULL,
        round_date TEXT NOT NULL,
        open_price DECIMAL(20,8) NOT NULL,
        close_price DECIMAL(20,8) NOT NULL,
        high_price DECIMAL(20,8) NOT NULL,
        low_price DECIMAL(20,8) NOT NULL,
        direction TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT NOW() NOT NULL
      )
    `);
    console.log('Round results table ready');

    // Inquiry templates table (답변 템플릿)
    await client.query(`
      CREATE TABLE IF NOT EXISTS inquiry_templates (
        id SERIAL PRIMARY KEY,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT NOW() NOT NULL
      )
    `);
    console.log('Inquiry templates table ready');

    // ── Missing tables ──────────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS round_forced_directions (
        id SERIAL PRIMARY KEY,
        symbol TEXT NOT NULL,
        duration INTEGER NOT NULL,
        round_number INTEGER NOT NULL,
        forced_direction TEXT NOT NULL,
        date_key TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT NOW() NOT NULL
      )
    `).catch(() => {});

    await client.query(`
      CREATE TABLE IF NOT EXISTS announcements (
        id SERIAL PRIMARY KEY,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        is_active BOOLEAN NOT NULL DEFAULT true,
        is_pinned BOOLEAN NOT NULL DEFAULT false,
        display_date TIMESTAMP DEFAULT NOW() NOT NULL,
        created_at TIMESTAMP DEFAULT NOW() NOT NULL,
        updated_at TIMESTAMP DEFAULT NOW() NOT NULL
      )
    `).catch(() => {});

    await client.query(`
      CREATE TABLE IF NOT EXISTS transaction_requests (
        id SERIAL PRIMARY KEY,
        user_id VARCHAR NOT NULL REFERENCES users(id),
        type TEXT NOT NULL,
        amount DECIMAL(20, 0) NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        bank_name TEXT,
        account_holder TEXT,
        account_number TEXT,
        sender_name TEXT,
        admin_note TEXT,
        processed_by VARCHAR,
        processed_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT NOW() NOT NULL
      )
    `).catch(() => {});

    await client.query(`
      CREATE TABLE IF NOT EXISTS affiliate_commissions (
        id SERIAL PRIMARY KEY,
        affiliate_id VARCHAR NOT NULL,
        user_id VARCHAR NOT NULL,
        bet_id INTEGER NOT NULL,
        bet_amount DECIMAL(20, 0) NOT NULL,
        commission_amount DECIMAL(20, 0) NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        created_at TIMESTAMP DEFAULT NOW() NOT NULL,
        settled_at TIMESTAMP
      )
    `).catch(() => {});

    await client.query(`
      CREATE TABLE IF NOT EXISTS blocked_ips (
        id SERIAL PRIMARY KEY,
        ip_address TEXT NOT NULL UNIQUE,
        reason TEXT,
        blocked_by VARCHAR NOT NULL,
        created_at TIMESTAMP DEFAULT NOW() NOT NULL
      )
    `).catch(() => {});

    await client.query(`
      CREATE TABLE IF NOT EXISTS maintenance_symbols (
        id SERIAL PRIMARY KEY,
        symbol TEXT NOT NULL UNIQUE,
        reason TEXT,
        started_at TIMESTAMP DEFAULT NOW() NOT NULL,
        created_by VARCHAR NOT NULL
      )
    `).catch(() => {});

    console.log('Additional tables ready');

    // ── Missing columns — users ──────────────────────────────────────────────
    const userColMigrations = [
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS birth_date TEXT`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS resident_number TEXT`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS region TEXT`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS branch_code TEXT`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS affiliate_id VARCHAR`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS approval_status TEXT NOT NULL DEFAULT 'pending'`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_ip TEXT`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS auto_bet_enabled BOOLEAN NOT NULL DEFAULT false`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS auto_bet_multiplier REAL NOT NULL DEFAULT 10`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS is_betting_blocked BOOLEAN NOT NULL DEFAULT false`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS forced_bet_direction TEXT`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS max_execution_enabled BOOLEAN NOT NULL DEFAULT true`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS pending_balance_adjustment DECIMAL(20,0) NOT NULL DEFAULT '0'`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS always_pending_enabled BOOLEAN NOT NULL DEFAULT false`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS telegram_notify_enabled BOOLEAN NOT NULL DEFAULT false`,
    ];
    for (const sql of userColMigrations) {
      await client.query(sql).catch(() => {});
    }

    // ── Missing columns — bets ───────────────────────────────────────────────
    const betColMigrations = [
      `ALTER TABLE bets ADD COLUMN IF NOT EXISTS round_number INTEGER NOT NULL DEFAULT 1`,
      `ALTER TABLE bets ADD COLUMN IF NOT EXISTS bet_date_key TEXT`,
      `ALTER TABLE bets ADD COLUMN IF NOT EXISTS forced_outcome TEXT`,
      `ALTER TABLE bets ADD COLUMN IF NOT EXISTS max_execution_applied BOOLEAN NOT NULL DEFAULT false`,
      `ALTER TABLE bets ADD COLUMN IF NOT EXISTS original_amount DECIMAL(20,8)`,
      `ALTER TABLE bets ADD COLUMN IF NOT EXISTS balance_before DECIMAL(20,8)`,
      `ALTER TABLE bets ADD COLUMN IF NOT EXISTS balance_after DECIMAL(20,8)`,
    ];
    for (const sql of betColMigrations) {
      await client.query(sql).catch(() => {});
    }
    // New bets carry their KST date so the database can enforce one bet per
    // user/symbol/duration/round without touching historical duplicate rows.
    await client.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS bets_one_per_user_round_idx
      ON bets (user_id, symbol, duration, round_number, bet_date_key)
      WHERE bet_date_key IS NOT NULL
    `).catch((error) => {
      console.error('Could not create one-bet-per-round index:', error.message);
    });

    // ── Missing columns — messages ───────────────────────────────────────────
    await client.query(`ALTER TABLE messages ADD COLUMN IF NOT EXISTS deleted_for_user BOOLEAN NOT NULL DEFAULT false`).catch(() => {});

    console.log('Schema migrations complete');

    // Ensure all admin users are approved (migration for existing data)
    await client.query(`
      UPDATE users SET approval_status = 'approved' WHERE role = 'admin' AND approval_status != 'approved'
    `);
    console.log('Admin users approval status verified');

    // Auto-create admin user if none exists
    const { username: adminUsername, password: adminPassword } = ADMIN_CREDENTIALS;
    const adminCheck = await client.query(`SELECT id FROM users WHERE role = 'admin' LIMIT 1`);
    if (adminCheck.rows.length === 0) {
      await client.query(`
        INSERT INTO users (id, username, password, name, role, is_active, approval_status, balance, total_deposit, total_withdrawal, total_bet, total_win)
        VALUES (gen_random_uuid(), $1, $2, '관리자', 'admin', true, 'approved', '0', '0', '0', '0', '0')
        ON CONFLICT (username) DO UPDATE SET role = 'admin', is_active = true, approval_status = 'approved'
      `, [adminUsername, adminPassword]);
      console.log('Admin user created:', adminUsername);
    } else {
      // Sync admin password with env var in case it changed
      await client.query(`
        UPDATE users SET password = $1, username = $2, approval_status = 'approved', is_active = true
        WHERE role = 'admin'
      `, [adminPassword, adminUsername]);
      console.log('Admin user synced with env vars');
    }

    client.release();

    console.log('Seeding admin user if not exists...');
    const {
      username: configuredAdminUsername,
      password: configuredAdminPassword,
    } = ADMIN_CREDENTIALS;
    const [existingAdmin] = await db.select().from(schema.users)
      .where(eq(schema.users.role, 'admin'))
      .limit(1);
    const [configuredUsernameUser] = await db.select().from(schema.users)
      .where(eq(schema.users.username, configuredAdminUsername))
      .limit(1);
    
    if (!existingAdmin) {
      if (configuredUsernameUser) {
        console.warn('Configured administrator username is already in use; keeping the existing user account and creating a separate administrator username is required.');
      } else {
        await db.insert(schema.users).values({
          username: configuredAdminUsername,
          password: configuredAdminPassword,
          name: '관리자',
          role: 'admin',
          balance: '100000000',
          approvalStatus: 'approved',
        });
        console.log('Admin user created from configured administrator credentials');
      }
    } else {
      // Keep the existing administrator record aligned with the configured credentials.
      await db.update(schema.users)
        .set(configuredUsernameUser && configuredUsernameUser.id !== existingAdmin.id
          ? { password: configuredAdminPassword, approvalStatus: 'approved' }
          : {
              username: configuredAdminUsername,
              password: configuredAdminPassword,
              approvalStatus: 'approved',
            })
        .where(eq(schema.users.id, existingAdmin.id));
      console.log(configuredUsernameUser && configuredUsernameUser.id !== existingAdmin.id
        ? 'Admin user password verified; configured username is reserved by an existing member account'
        : 'Admin user verified and updated');
    }

    const [existingDemo] = await db.select().from(schema.users).where(eq(schema.users.username, 'demo'));
    
    if (!existingDemo) {
      await db.insert(schema.users).values({
        username: 'demo',
        password: _codeBackupRandomBytes(32).toString("hex"),
        name: '데모 사용자',
        role: 'user',
        balance: '10000000',
        approvalStatus: 'approved',
      });
      console.log('Demo user created with an undisclosed random password');
    } else {
      // Ensure existing demo is approved
      if (existingDemo.approvalStatus !== 'approved') {
        await db.update(schema.users)
          .set({ approvalStatus: 'approved' })
          .where(eq(schema.users.username, 'demo'));
        console.log('Demo user approval status updated');
      }
      console.log('Demo user already exists');
    }

    // SERIAL 시퀀스 자동 재설정
    // GitHub DB 복원 등으로 시퀀스가 실제 max(id)보다 낮아지면 INSERT 시
    // "duplicate key" 오류가 발생하므로, 서버 시작마다 항상 max(id)+1로 맞춤
    try {
      const client2 = await pool.connect();
      await client2.query(`
        SELECT setval(pg_get_serial_sequence('bets', 'id'),
          GREATEST(COALESCE((SELECT MAX(id) FROM bets), 0) + 1, 1), false);
        SELECT setval(pg_get_serial_sequence('round_forced_directions', 'id'),
          GREATEST(COALESCE((SELECT MAX(id) FROM round_forced_directions), 0) + 1, 1), false);
        SELECT setval(pg_get_serial_sequence('transaction_requests', 'id'),
          GREATEST(COALESCE((SELECT MAX(id) FROM transaction_requests), 0) + 1, 1), false);
        SELECT setval(pg_get_serial_sequence('login_history', 'id'),
          GREATEST(COALESCE((SELECT MAX(id) FROM login_history), 0) + 1, 1), false);
        SELECT setval(pg_get_serial_sequence('messages', 'id'),
          GREATEST(COALESCE((SELECT MAX(id) FROM messages), 0) + 1, 1), false);
        SELECT setval(pg_get_serial_sequence('announcements', 'id'),
          GREATEST(COALESCE((SELECT MAX(id) FROM announcements), 0) + 1, 1), false);
        SELECT setval(pg_get_serial_sequence('inquiries', 'id'),
          GREATEST(COALESCE((SELECT MAX(id) FROM inquiries), 0) + 1, 1), false);
        SELECT setval(pg_get_serial_sequence('round_results', 'id'),
          GREATEST(COALESCE((SELECT MAX(id) FROM round_results), 0) + 1, 1), false);
        SELECT setval(pg_get_serial_sequence('inquiry_templates', 'id'),
          GREATEST(COALESCE((SELECT MAX(id) FROM inquiry_templates), 0) + 1, 1), false);
      `);
      client2.release();
      console.log('Serial sequences verified and reset if needed');
    } catch (seqErr) {
      console.warn('Sequence reset warning (non-fatal):', seqErr instanceof Error ? seqErr.message : seqErr);
    }

    console.log('Database initialization complete');

  } catch (error) {
    console.error('Database initialization failed:', error instanceof Error ? error.message : error);
    throw error;
  }
}
