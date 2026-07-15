import { rm } from "node:fs/promises";

await Promise.all(
  [
    new URL("../apps/api/dist/", import.meta.url),
    new URL("../apps/miniprogram/dist/", import.meta.url),
    new URL("../packages/contracts/dist/", import.meta.url),
  ].map((directory) => rm(directory, { force: true, recursive: true })),
);
