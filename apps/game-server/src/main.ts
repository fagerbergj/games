import { closeGameServerSentry, initGameServerSentry } from "./sentry";
import { startGameServer } from "./server";

initGameServerSentry();

const port = Number(process.env.PORT ?? 3001);
const server = startGameServer({ port });

let shuttingDown = false;
const shutdown = async () => {
  if (shuttingDown) return;
  shuttingDown = true;
  try {
    await server.close();
  } finally {
    await closeGameServerSentry(2000);
    process.exit(0);
  }
};

for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.on(signal, () => void shutdown());
}

console.log(`game-server listening on :${port}`);
