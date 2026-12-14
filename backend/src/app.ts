import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/env';
import api from './routes';
import { errorHandler, notFound } from './middlewares/errorHandler';
import { registerListeners } from './events/listeners';

export function createApp() {
  registerListeners();
  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors({ origin: env.corsOrigins, credentials: true }));
  app.use(express.json({ limit: '200kb' }));
  app.use(cookieParser());
  app.use('/api', api);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
