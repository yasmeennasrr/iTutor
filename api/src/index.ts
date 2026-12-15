import Fastify from "fastify";
import { buildApp } from "./create-app.js";

const fastify = Fastify({ logger: true, bodyLimit: 1_048_576, exposeHeadRoutes: false });
await buildApp(fastify);
void fastify.listen({ host: "0.0.0.0", port: Number(process.env.PORT ?? 3000) });
