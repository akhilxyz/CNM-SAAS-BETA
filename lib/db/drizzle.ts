import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

// Removed explicit .env file loading to rely on Cloud Run injected environment variables
if (process.env.NODE_ENV !== 'production') {
  dotenv.config();
}

if (!process.env.POSTGRES_URL) {
  throw new Error('POSTGRES_URL environment variable is not set');
}

declare global {
  var db: ReturnType<typeof initDb> | undefined;
}

const initDb = () => {
  let client;
  if (process.env.POSTGRES_URL?.includes('cloudsql')) {
    // Expected format: postgresql://user:password@/dbname?host=/cloudsql/projectName:region:dbName
    // Split URL and parse manually to avoid postgres-js internal URI parsing errors
    const match = process.env.POSTGRES_URL.match(
      /postgresql:\/\/([^:]+):([^@]+)@\/([^?]+)\?host=(.*)/
    );
    if (!match) throw new Error("Invalid Cloud SQL POSTGRES_URL format");

    client = postgres({
      user: decodeURIComponent(match[1]),
      password: decodeURIComponent(match[2]),
      database: decodeURIComponent(match[3]),
      host: match[4],
      ssl: false,
      max: 10
    });
  } else {
    // Local / direct connection
    const isLocal = process.env.POSTGRES_URL?.includes('localhost') || process.env.POSTGRES_URL?.includes('127.0.0.1');
    client = postgres(process.env.POSTGRES_URL!, {
      ssl: isLocal ? false : 'require',
      max: 10,
    });
  }
  return drizzle(client, { schema });
};

// Use global singleton in dev to avoid connection exhaustion on hot reload
// but don't cache across module reloads (schema changes require restart)
if (!global.db) {
  global.db = initDb();
}

export const db = global.db;
