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
    const logs = await AuditLog.findAll({
      include: [{ model: User, as: 'actor', attributes: ['id', 'full_name', 'role'] }],
      order: [['occurred_at', 'DESC'], ['id', 'DESC']],
    });
    return res.status(200).json({ logs });
  } catch (err) {
    next(err);
  }
});


//////////////////////////////////////////////////////////////////////////////////
//                                                                              //
//    Daca consideri ca trebuie modificari la aceasta functie bine              //
//      dar sa sti ca am facut-o eu deocamdata, imi trebuia la istoric          //
//                                                                              //
//////////////////////////////////////////////////////////////////////////////////

// GET /api/audit/requests/:requestId (Reconstrucția cronologiei unei cereri)
router.get('/requests/:requestId', authenticateToken, async (req, res, next) => {
  try {
    const request = await Request.findByPk(req.params.requestId);
    if (!request) {
      return res.status(404).json({ error: 'Cererea nu a fost găsită.' });
    }

    // Protecție anti-IDOR (SEC): solicitantul vede doar cronologia propriilor cereri
    if (req.user.role === 'applicant' && request.applicant_id !== req.user.id) {
      return res.status(403).json({ error: 'Acces interzis la istoricul acestei cereri.' });
    }

    const logs = await AuditLog.findAll({
      where: { request_id: req.params.requestId },
      include: [
        { model: User, as: 'actor', attributes: ['id', 'full_name', 'role'] },
      ],
      order: [['occurred_at', 'ASC'], ['id', 'ASC']],
    });

    return res.status(200).json({ logs });
  } catch (err) {
    next(err);
  }
});
//////////////////////////////////////////////////////////////////////////////////
//                                                                              //
//                            doar pana aici                                    //
//                                                                              //
//////////////////////////////////////////////////////////////////////////////////




// Rute explicite de protecție (dovadă pentru testele negative AUD)
router.put('/:id', authenticateToken, (req, res) => {
  res.status(403).json({ error: 'Jurnalul de audit este imutabil și nu poate fi modificat.' });
});

router.delete('/:id', authenticateToken, (req, res) => {
  res.status(403).json({ error: 'Jurnalul de audit este imutabil și nu poate fi șters.' });
});

export default router;
