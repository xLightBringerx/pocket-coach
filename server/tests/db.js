const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");

let mongo;

// Start an empty database in memory and connect to it
async function connect() {
  mongo = await MongoMemoryServer.create();
  // runtimeAdapters works around a MongoDB driver bug that only happens under Jest
  await mongoose.connect(mongo.getUri(), { runtimeAdapters: { os: require("os") } });
}

// Empty every collection, so each test starts clean
async function clear() {
  const collections = await mongoose.connection.db.collections();
  for (const collection of collections) {
    await collection.deleteMany({});
  }
}

// Disconnect and throw the database away
async function close() {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
}

module.exports = { connect, clear, close };