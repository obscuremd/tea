import { createServer } from 'node:http';
import mongoose from 'mongoose';
import { createApp } from './app';
import { config } from './config';
import { attachSocket } from './socket';

async function main() {
  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 15_000 });
  console.log(`Connected to MongoDB (database "${mongoose.connection.db?.databaseName}")`);

  const server = createServer(createApp());
  attachSocket(server);
  server.listen(config.port, () => {
    console.log(`Tea API on http://localhost:${config.port}  (chat socket on the same port)`);
    if (!config.mail.enabled)
      console.log('Email is not set up: sign-up codes are printed here instead.');
    if (!config.cloudinary.enabled)
      console.log('Cloudinary is not set up: uploads are switched off.');
  });

  const stop = async () => {
    server.close();
    await mongoose.disconnect();
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
