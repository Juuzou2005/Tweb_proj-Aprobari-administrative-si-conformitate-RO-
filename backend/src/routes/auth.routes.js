import { Router } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { User } from '../../db/models.js';
import { authenticateToken } from '../middleware/auth.js';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_key_change_in_prod';

// =====================================================================
// ZONA A: RUTE AUTENTIFICARE (Login, Sesiune)
// =====================================================================

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    // TODO (A):
    // 1. Citește email și password din req.body
    // 2. Caută utilizatorul în User.findOne({ where: { email } })
    // 3. Compară parola cu bcrypt.compare(password, user.password_hash)
    // 4. Generează JWT cu { id: user.id, email: user.email, role: user.role }
    // 5. Returnează { token, user: { id, full_name, email, role } } (FĂRĂ password_hash!)
    res.status(501).json({ message: 'TODO (A): Login neimplementat' });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/me
router.get('/me', authenticateToken, async (req, res, next) => {
  try {
    // TODO (A): Returnează datele utilizatorului curent din req.user.id
    res.status(501).json({ message: 'TODO (A): /me neimplementat' });
  } catch (err) {
    next(err);
  }
});

export default router;