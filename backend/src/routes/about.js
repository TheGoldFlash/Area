import { Router } from 'express';
import { buildAbout } from '../about/buildAbout.js';

export const aboutRouter = Router();

aboutRouter.get('/about.json', (req, res) => {
  res.json(buildAbout());
});
