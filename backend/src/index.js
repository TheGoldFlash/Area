import express from 'express';
import { db } from './db.js';

const app = express();
const port = process.env.PORT || 8080;

app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ status: 'ok', uptime: process.uptime() });
});

await db.migrate.latest();
app.listen(port, () => console.log(`Backend listening on ${port}`));
