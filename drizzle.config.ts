import { defineConfig } from "drizzle-kit";

// Used by `npm run db:generate` to turn src/server/db/schema.ts into SQL migrations in ./drizzle.
// The app applies those migrations itself on startup (src/server/db/index.ts).
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/server/db/schema.ts",
  out: "./drizzle",
});
