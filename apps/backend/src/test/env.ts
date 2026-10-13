// Imported first by tests that pull in modules which build the Neon client at
// import time. Nothing connects until a query runs, and the tests inject fakes.
process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test';
