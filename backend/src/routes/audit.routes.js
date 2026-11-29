import { Router } from 'express';
import { AuditLog, User, Request } from '../../db/models.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = Router();

// =====================================================================
// ZONA R: JURNAL AUDIT & RECONSTRUCȚIE CRONOLOGIE (Pachet AUD)
// =====================================================================

// GET /api/audit (Lista completă a evenimentelor — doar pentru admin)
router.get('/', authenticateToken, requireRole('admin'), async (req, res, next) => {
  try {
    // TODO (R): Returnează intrările din AuditLog ordonate descrescător după occurred_at, cu actorul inclus
    res.status(501).json({ message: 'TODO (R): Jurnal general audit' });
  } catch (err) {
    next(err);
  }
});

// GET /api/audit/requests/:requestId (Reconstrucția cronologiei unei cereri)
router.get('/requests/:requestId', authenticateToken, async (req, res, next) => {
  try {
    // TODO (R):
    // - Verifică dreptul de acces (admin/reviewer sau solicitantul proprietar al cererii — SEC)
    // - Returnează toate evenimentele din AuditLog pentru requestId ordonate cronologic (ASC)
    res.status(501).json({ message: 'TODO (R): Cronologie cerere' });
  } catch (err) {
    next(err);
  }
});

// Rute explicite de protecție (dovadă pentru testele negative AUD)
router.put('/:id', authenticateToken, (req, res) => {
  res.status(403).json({ error: 'Jurnalul de audit este imutabil și nu poate fi modificat.' });
});

router.delete('/:id', authenticateToken, (req, res) => {
  res.status(403).json({ error: 'Jurnalul de audit este imutabil și nu poate fi șters.' });
});

export default router;