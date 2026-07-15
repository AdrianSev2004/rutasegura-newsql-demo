const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
require("dotenv").config();

const databaseUrl = process.env.DATABASE_URL || "postgresql://root@localhost:26257/rutasegura?sslmode=disable";
const adminUrl = databaseUrl.replace(/\/rutasegura(\?|$)/, "/defaultdb$1");

const appPool = new Pool({ connectionString: databaseUrl });

async function initDatabase() {
  const adminPool = new Pool({ connectionString: adminUrl });
  try {
    await adminPool.query("CREATE DATABASE IF NOT EXISTS rutasegura");
  } finally {
    await adminPool.end();
  }

  const schemaPath = path.join(__dirname, "schema.sql");
  const schema = fs.readFileSync(schemaPath, "utf8");
  await appPool.query(schema);
}

module.exports = {
  pool: appPool,
  initDatabase
};
