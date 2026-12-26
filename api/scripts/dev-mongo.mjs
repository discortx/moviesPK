// Starts a temporary MongoDB for local work: npm run mongo:dev
// The data is deleted when you stop it with Ctrl+C.
import { MongoMemoryServer } from "mongodb-memory-server";

const server = await MongoMemoryServer.create({
  instance: { port: Number(process.env.MONGO_PORT ?? 27017), ip: "127.0.0.1" },
  binary: { version: "7.0.14" },
});
console.log(`MongoDB ready at ${server.getUri()}`);
