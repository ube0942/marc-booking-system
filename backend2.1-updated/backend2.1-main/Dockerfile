FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install --omit=dev

COPY . .

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "require('http').get('http://localhost:5000/api/health', res => process.exit(res.statusCode === 200 ? 0 : 1)).on('error', () => process.exit(1))"

# Waits for the database, applies the schema (createTables.js is
# idempotent — CREATE TABLE IF NOT EXISTS plus swallowed duplicate-
# column errors — so re-running it on every container start is safe),
# seeds the admin account if it doesn't exist yet, then starts the
# server. One command instead of four manual setup steps.
CMD ["sh", "-c", "node wait-for-db.js && node createTables.js && node src/scripts/seedAdmin.js && node server.js"]
