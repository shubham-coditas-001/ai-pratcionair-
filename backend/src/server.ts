import { createApp } from './app';
import { env } from './config/env';
import { startJobs } from './jobs';

createApp().listen(env.port, () => {
  console.log(`GateKeeper API listening on http://localhost:${env.port}`);
  startJobs();
});
