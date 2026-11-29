import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_key_change_in_prod';

// =====================================================================
// ZONA A: MIDDLEWARE AUTENTIFICARE & VERIFICARE ROLURI (SEC)
// =====================================================================

export function authenticateToken(req, res, next) {
  // TODO (A): Extrage token-ul din header-ul Authorization ("Bearer <token>")
  // Verifică-l cu jwt.verify(...) și salvează datele în req.user = { id, email, role }
  // Dacă lipsește -> return res.status(401).json({ error: 'Token lipsă' })
  // Dacă e invalid -> return res.status(403).json({ error: 'Token invalid' })
  next();
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    // TODO (A): Verifică dacă req.user.role se află în allowedRoles
    // Dacă nu -> return res.status(403).json({ error: 'Acces interzis' })
    next();
  };
}