import { Router } from 'express';
import { sequelize } from '../../db/database.js';
import { Request, Attachment, AuditLog, User } from '../../db/models.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = Router();

// Toate rutele de cereri necesită autentificare
router.use(authenticateToken);

// =====================================================================
// ZONA B (& comun): LISTARE CU FILTRARE, SORTARE, PAGINARE + DETALII
// =====================================================================

// GET /api/requests?status=...&sort=...&page=1&limit=10
router.get('/', async (req, res, next) => {
  try {
    // TODO (B):
    // - Filtrare (ex: status, căutare în title), ordonare și paginare (limit/offset)
    // - Atenție SEC: dacă req.user.role === 'applicant', filtrează obligatoriu după applicant_id === req.user.id!
    // - Nu include câmpul BLOB `content` din Attachment la listare!
    res.status(501).json({ message: 'TODO (B): Listare cereri' });
  } catch (err) {
    next(err);
  }
});

// GET /api/requests/:id (verificare anti-IDOR — SEC)
router.get('/:id', async (req, res, next) => {
  try {
    // TODO (A / B):
    // - Găsește cererea după ID
    // - Dacă role === 'applicant' și request.applicant_id !== req.user.id -> return 403 Forbidden (anti-IDOR)
    res.status(501).json({ message: 'TODO: Detalii cerere' });
  } catch (err) {
    next(err);
  }
});

// =====================================================================
// ZONA A: OPERAȚII SOLICITANT (Creare, Editare, Atașament, Depunere)
// =====================================================================

// POST /api/requests (Creare cerere în starea 'draft')
router.post('/', requireRole('applicant'), async (req, res, next) => {
  try {
    // TODO (A): Creează cerere nouă + intrare în AuditLog (în tranzacție)
    res.status(501).json({ message: 'TODO (A): Creare cerere' });
  } catch (err) {
    next(err);
  }
});

// PUT /api/requests/:id (Editare cerere — doar în 'draft' sau 'needs_clarification')
router.put('/:id', requireRole('applicant'), async (req, res, next) => {
  try {
    // TODO (A):
    // - Verifică să fie cererea lui (applicant_id === req.user.id)
    // - Verifică statusul să fie 'draft' sau 'needs_clarification'
    // - Invariantă: NU șterge și NU modifică intrările existente din AuditLog!
    res.status(501).json({ message: 'TODO (A): Editare cerere' });
  } catch (err) {
    next(err);
  }
});

// POST /api/requests/:id/submit (Tranziție: 'draft' / 'needs_clarification' -> 'submitted')
router.post('/:id/submit', requireRole('applicant'), async (req, res, next) => {
  try {
    // TODO (A): În sequelize.transaction(), schimbă status -> 'submitted' și scrie în AuditLog
    res.status(501).json({ message: 'TODO (A): Depunere cerere' });
  } catch (err) {
    next(err);
  }
});

// =====================================================================
// ZONA R: OPERAȚII ADMINISTRATOR (Repartizare evaluator)
// =====================================================================

// POST /api/requests/:id/assign (Tranziție: 'submitted' -> 'under_review')
router.post('/:id/assign', requireRole('admin'), async (req, res, next) => {
  try {
    // TODO (R):
    // - Primește reviewer_id din req.body
    // - În sequelize.transaction(), setează reviewer_id, status -> 'under_review' și scrie în AuditLog
    res.status(501).json({ message: 'TODO (R): Repartizare evaluator' });
  } catch (err) {
    next(err);
  }
});

// =====================================================================
// ZONA B: OPERAȚII EVALUATOR / CORECTOR (Clarificări, Aprobare, Respingere)
// =====================================================================

// POST /api/requests/:id/decide (Tranziție din 'under_review' -> 'needs_clarification' / 'approved' / 'rejected')
router.post('/:id/decide', requireRole('reviewer'), async (req, res, next) => {
  try {
    // TODO (B):
    // - Primește { decision, reason } din req.body (reason este obligatoriu!)
    // - Verifică cererea să fie în 'under_review' și alocată acestui evaluator (reviewer_id === req.user.id)
    // - În sequelize.transaction(), actualizează statusul și inserează în AuditLog decizia + reason
    res.status(501).json({ message: 'TODO (B): Decizie evaluator' });
  } catch (err) {
    next(err);
  }
});

export default router;