import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_key_change_in_prod';

// =====================================================================
// ZONA A: MIDDLEWARE AUTENTIFICARE & VERIFICARE ROLURI (SEC)
// =====================================================================

export function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  // Format așteptat: "Bearer <token>"
  const token = authHeader && authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : null;

  if (!token) {
    return res.status(401).json({ error: 'Token de autentificare lipsă.' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = {
      id: decoded.id,
      email: decoded.email,
      role: decoded.role,
    };
    next();
  } catch (err) {
    return res.status(403).json({ error: 'Token invalid sau expirat.' });
  }
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Utilizator neautentificat.' });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: 'Acces interzis: nu aveți permisiunile necesare pentru această acțiune.',
      });
    }

    next();
  };
}