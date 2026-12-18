import { Router } from 'express';
import { calculatorPage } from '../controllers/calculator.controller.js';

const router = Router();

router.get('/', calculatorPage);

export default router;