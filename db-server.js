/**
 * db-server.js — SQL Server bağlantı modülü (Node.js)
 * mssql paketi kullanır; tüm sorgular parameterized (SQL injection yok).
 */

const sql = require('mssql');
require('dotenv').config();

const config = {
  server:   process.env.DB_SERVER   || 'localhost',
  database: process.env.DB_DATABASE || 'BagisTakipDB',
  options: {
    encrypt:              false,
    trustServerCertificate: true
  },
  // Windows Authentication için:
  // domain: process.env.DB_DOMAIN,
  // authentication: { type: 'ntlm', options: { userName: process.env.DB_USER, password: process.env.DB_PASSWORD, domain: '' } }
  //
  // SQL Server Authentication için:
  user:     process.env.DB_USER     || 'sa',
  password: process.env.DB_PASSWORD || ''
};

let pool;

async function getPool() {
  if (!pool) pool = await sql.connect(config);
  return pool;
}

/**
 * Parameterized SELECT/INSERT/UPDATE/DELETE
 * @param {string} queryStr  — SQL string (@param placeholder)
 * @param {object} params    — { paramName: { type, value } }
 */
async function query(queryStr, params = {}) {
  const p = await getPool();
  const req = p.request();
  for (const [name, { type, value }] of Object.entries(params)) {
    const sqlType = resolveSqlType(type);
    req.input(name, sqlType, value);
  }
  const result = await req.query(queryStr);
  return result.recordset;
}

async function queryOne(queryStr, params = {}) {
  const rows = await query(queryStr, params);
  return rows[0] || null;
}

/**
 * Stored Procedure çalıştır
 */
async function execSP(spName, params = {}) {
  const p = await getPool();
  const req = p.request();
  for (const [name, { type, value }] of Object.entries(params)) {
    req.input(name, resolveSqlType(type), value);
  }
  return req.execute(spName);
}

function resolveSqlType(type) {
  switch (type) {
    case 'Int':           return sql.Int;
    case 'VarChar':       return sql.VarChar;
    case 'NVarChar':      return sql.NVarChar;
    case 'Decimal(18,2)': return sql.Decimal(18, 2);
    case 'Bit':           return sql.Bit;
    case 'DateTime':      return sql.DateTime;
    default:              return sql.VarChar;
  }
}

module.exports = { query, queryOne, execSP };
