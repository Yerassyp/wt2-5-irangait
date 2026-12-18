import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import apiRoutes from './routes/api.routes.js';
import calculatorRoutes from './routes/calculator.routes.js';
import eventsRoutes from './routes/events.routes.js';
import pagesRoutes from './routes/pages.routes.js';
import { errorHandler } from './middlewares/error-handler.js';
import { requestLogger } from './middlewares/logger.js';
import { notFoundHandler } from './middlewares/not-found.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

app.disable('x-powered-by');
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// 1. Parsers and static assets
app.use(express.urlencoded({ extended: false }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// 2. Request logger
app.use(requestLogger);

// 3. Routers with prefixes
app.use('/', pagesRoutes);
app.use('/events', eventsRoutes);
app.use('/calculator', calculatorRoutes);
app.use('/api', apiRoutes);

// 4. 404 handler
app.use(notFoundHandler);

// 5. Central error handler (4 parameters)
app.use(errorHandler);

export default app;