// package.json's "db:migrate" script pointed here, but this file never
// existed. createTables.js at the project root is the single source of
// truth for the schema — this just runs it via `npm run db:migrate`.
require("../../createTables");
