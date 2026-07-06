import path from "node:path";
import dotenv from "dotenv";

dotenv.config({
  path: [
    path.resolve(process.cwd(), ".env.local"),
    path.resolve(process.cwd(), "../.env.local"),
    path.resolve(process.cwd(), ".env")
  ]
});

const [{ app }, { prisma }] = await Promise.all([import("./app"), import("./db")]);
const port = Number(process.env.PORT ?? 3001);

const server = app.listen(port, () => {
  console.log(`Relay API listening on http://localhost:${port}`);
});

async function shutdown() {
  server.close();
  await prisma.$disconnect();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
