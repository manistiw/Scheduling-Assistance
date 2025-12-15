import express from 'express';
import dotenv from 'dotenv';
import swaggerUi from 'swagger-ui-express';
import fs from 'fs';
import yaml from 'yaml';
import { initializeDatabase, seedDatabase } from './db/migrations';
import routes from './routes';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Load Swagger spec
let swaggerFilePath = './api.yaml';
if (!fs.existsSync(swaggerFilePath)) {
  swaggerFilePath = '/app/api.yaml';
}
if (!fs.existsSync(swaggerFilePath)) {
  swaggerFilePath = '../api.yaml';
}
const swaggerFile = fs.readFileSync(swaggerFilePath, 'utf8');
const swaggerSpec = yaml.parse(swaggerFile);

// Middleware
app.use(express.json());

// Swagger UI
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  customCss: '.swagger-ui { max-width: 1200px; margin: 0 auto; }',
  customSiteTitle: 'Shift Scheduling API Documentation'
}));

// Routes
app.use('/', routes);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Error handling
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error', message: err.message });
});

// Start server
async function start() {
  try {
    console.log('Initializing database...');
    await initializeDatabase();
    console.log('Seeding database...');
    await seedDatabase();

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

start();
