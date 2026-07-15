import { createApp } from "./app.js";

const port = Number.parseInt(process.env.PORT ?? "3000", 10);
const host = process.env.API_HOST ?? "127.0.0.1";

if (!Number.isInteger(port) || port < 1 || port > 65_535) {
  throw new Error("PORT 必须是 1 到 65535 之间的整数");
}

createApp().listen(port, host, () => {
  console.log(`luwa-find-fish-api listening at http://${host}:${port}`);
});
