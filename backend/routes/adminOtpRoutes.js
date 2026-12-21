import { Router } from 'express';
import { sendAdminOtp, verifyAdminOtp } from '../controllers/adminOtpController.js';

const router = Router();

router.post('/send', sendAdminOtp);
router.post('/verify', verifyAdminOtp);

export default router;
