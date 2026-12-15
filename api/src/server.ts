import { buildApp } from "./create-app.js";

const app = await buildApp();
await app.listen({ host: "0.0.0.0", port: Number(process.env.PORT ?? 3000) });
