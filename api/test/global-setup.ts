import { MongoBinary } from "mongodb-memory-server";

// Download the MongoDB binary once, before any test file runs. Without this, the four
// files that start a MongoMemoryServer all fetch it at once in `beforeAll` on a cold CI
// runner, and one of them can exceed the hook timeout (main run #184 after PR #99).
export default async function setup(): Promise<void> {
  await MongoBinary.getPath({ version: "7.0.14" });
}
