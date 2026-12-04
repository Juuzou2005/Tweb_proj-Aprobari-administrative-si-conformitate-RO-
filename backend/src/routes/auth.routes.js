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
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Emailul și parola sunt obligatorii.' });
    }

    // 1. Caută utilizatorul în baza de date (case-insensitive pe SQLite)
    const user = await User.findOne({ where: { email: email.trim().toLowerCase() } });
    if (!user) {
      // Mesaj generic pentru securitate (nu dezvăluim dacă emailul există sau nu)
      return res.status(401).json({ error: 'Credențiale invalide.' });
    }

    // 2. Compară parola introdusă cu hash-ul salvat în DB
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      return res.status(401).json({ error: 'Credențiale invalide.' });
    }

    // 3. Generează token-ul JWT (valabil 8 ore)
    const payload = {
      id: user.id,
      email: user.email,
      role: user.role,
    };
    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '8h' });

    // 4. Returnează token-ul și datele publice ale utilizatorului (FĂRĂ password_hash!)
    return res.status(200).json({
      token,
      user: {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/me
router.get('/me', authenticateToken, async (req, res, next) => {
  try {
    const user = await User.findByPk(req.user.id, {
      attributes: ['id', 'full_name', 'email', 'role'],
    });

    if (!user) {
      return res.status(404).json({ error: 'Utilizatorul nu a fost găsit.' });
    }

    return res.status(200).json({ user });
  } catch (err) {
    next(err);
  }
});

export default router;