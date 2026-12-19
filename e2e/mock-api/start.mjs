import { startMockApi } from "./server.mjs";

const port = Number(process.env.E2E_MOCK_API_PORT ?? 4010);
const server = await startMockApi({ port, host: "127.0.0.1" });
console.log(`E2E mock API listening on ${server.url}`);
