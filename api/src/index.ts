import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import mongoose from 'mongoose';
import { createApp } from './app';
import { config } from './config';
import { checkMail } from './lib/mail';
import { attachSocket } from './socket';

async function main() {
  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 15_000 });
  console.log(`Connected to MongoDB (database "${mongoose.connection.db?.databaseName}")`);

  const server = createServer(createApp());
  attachSocket(server);
  server.listen(config.port, () => {
    // the address your phone uses on the same Wi-Fi (what EXPO_PUBLIC_API_URL should be)
    const lan = Object.values(networkInterfaces())
      .flat()
      .find((i) => i && i.family === 'IPv4' && !i.internal)?.address;
    console.log(`Tea API on http://localhost:${config.port}  (chat socket on the same port)`);
    if (lan) console.log(`  from your phone: http://${lan}:${config.port}`);
    console.log(`  docs (Swagger): http://localhost:${config.port}/docs`);
    if (!config.mail.enabled)
      console.log('Email is not set up: sign-up codes are printed here instead.');
    else
      void checkMail().then((problem) => {
        if (problem)
          console.log(
            `Email login failed (${problem}).\n` +
              `  Fix SMTP_USER / SMTP_PASS in api/.env and restart.` +
              (config.isProduction ? '' : ' Until then codes are printed here.')
          );
      });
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
