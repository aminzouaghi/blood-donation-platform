import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import authRoutes from './routes/auth.routes.js';
import organizationRoutes from './routes/organization.routes.js';
import stockRoutes from './routes/stock.routes.js';
import bloodRequestRoutes from './routes/bloodRequest.routes.js';
import donorAlertRoutes from './routes/donorAlert.routes.js';
import orgAlertRoutes from './routes/orgAlert.routes.js';
import adminRoutes from './routes/admin.routes.js';
import { errorHandler } from './middleware/errorHandler.js';
import { prisma } from './lib/prisma.js';
import { startEscalationScheduler } from './services/escalation.service.js';

dotenv.config();

const app = express();
app.set('trust proxy', 1);
const port = process.env.PORT || 5000;
const clientOrigin = process.env.CLIENT_URL?.trim().replace(/\/+$/, '') || 'http://localhost:5173';

app.use(cors({
  origin: clientOrigin,
  credentials: true
}));

app.use(express.json());

// Healthcheck endpoint
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    message: 'Blood Network API is running',
    timestamp: new Date().toISOString()
  });
});

// Wilayas public endpoint (for registration selectors)
app.get('/api/wilayas', async (_req: Request, res: Response, next) => {
  try {
    const wilayas = await prisma.wilaya.findMany({
      orderBy: { code: 'asc' }
    });
    res.json({ wilayas });
  } catch (err) {
    next(err);
  }
});

// Auth & Roles API
app.use('/api/auth', authRoutes);

// Organizations & Verification API
app.use('/api/organizations', stockRoutes);
app.use('/api/organizations', organizationRoutes);

// Blood Requests API
app.use('/api/blood-requests', bloodRequestRoutes);

// Donor Alerts & Responses API
app.use('/api/donor', donorAlertRoutes);

// Organization Alerts & Offers API
app.use('/api/org-alerts', orgAlertRoutes);

// Super Admin Monitoring API
app.use('/api/admin', adminRoutes);

// Global Error Handler
app.use(errorHandler);

app.listen(port, () => {
  console.log(`[server]: Blood Network server running on http://localhost:${port}`);
  if (process.env.NODE_ENV !== 'test') {
    startEscalationScheduler();
  }
});

export default app;
