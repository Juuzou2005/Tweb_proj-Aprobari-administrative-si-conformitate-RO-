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
    const whereClause = {};

    // SEC: Solicitantul își vede strict propriile cereri
    if (req.user.role === 'applicant') {
      whereClause.applicant_id = req.user.id;
    }

    const requests = await Request.findAll({
      where: whereClause,
      include: [
        { model: Attachment, as: 'attachments', attributes: ['id', 'name', 'file_size'] },
      ],
      order: [['id', 'DESC']],
    });

    return res.status(200).json({ requests });
  } catch (err) {
    next(err);
  }
});

// GET /api/requests/:id (verificare anti-IDOR — SEC)
router.get('/:id', async (req, res, next) => {
  try {
    const request = await Request.findByPk(req.params.id, {
      include: [
        { model: Attachment, as: 'attachments', attributes: ['id', 'name', 'file_size'] },
        { model: User, as: 'applicant', attributes: ['id', 'full_name', 'email'] },
        { model: User, as: 'reviewer', attributes: ['id', 'full_name', 'email'] },
      ],
    });

    if (!request) {
      return res.status(404).json({ error: 'Cererea nu a fost găsită.' });
    }

    if (req.user.role === 'applicant' && request.applicant_id !== req.user.id) {
      return res.status(403).json({ error: 'Acces interzis la această cerere.' });
    }

    return res.status(200).json({ request });
  } catch (err) {
    next(err);
  }
});

// =====================================================================
// ZONA A: OPERAȚII SOLICITANT (Creare, Editare Draft, Atașament, Depunere)
// =====================================================================

// POST /api/requests (Creare cerere în starea 'draft' + opțional atașament PDF)
router.post('/', requireRole('applicant'), async (req, res, next) => {
  try {
    const { title, description, attachment } = req.body;

    if (!title || !title.trim() || !description || !description.trim()) {
      return res.status(400).json({ error: 'Titlul și descrierea sunt obligatorii.' });
    }

    const createdRequest = await sequelize.transaction(async (t) => {
      const newReq = await Request.create(
        {
          applicant_id: req.user.id,
          title: title.trim(),
          description: description.trim(),
          status: 'draft',
          updated_at: new Date().toISOString(),
        },
        { transaction: t }
      );

      if (attachment && attachment.name && attachment.base64) {
        const fileBuffer = Buffer.from(attachment.base64, 'base64');
        if (fileBuffer.length > 0) {
          await Attachment.create(
            {
              request_id: newReq.id,
              uploaded_by: req.user.id,
              name: attachment.name,
              file_size: fileBuffer.length,
              content: fileBuffer,
            },
            { transaction: t }
          );
        }
      }

      await AuditLog.create(
        {
          request_id: newReq.id,
          actor_id: req.user.id,
          old_status: null,
          new_status: 'draft',
          details: '[SUCCESS][CREATE] Cerere creată ca ciornă.',
        },
        { transaction: t }
      );

      return newReq;
    });

    return res.status(201).json({ request: createdRequest });
  } catch (err) {
    next(err);
  }
});

// PUT /api/requests/:id (Editare cerere — permisă DOAR cât timp este 'draft')
router.put('/:id', requireRole('applicant'), async (req, res, next) => {
  try {
    const request = await Request.findByPk(req.params.id);

    if (!request) {
      return res.status(404).json({ error: 'Cererea nu a fost găsită.' });
    }

    if (request.applicant_id !== req.user.id) {
      return res.status(403).json({ error: 'Acces interzis: nu poți modifica cererea altui utilizator.' });
    }

    if (request.status !== 'draft') {
      return res.status(400).json({ error: 'Doar cererile aflate în starea ciornă (draft) pot fi modificate.' });
    }

    const { title, description, attachment } = req.body;

    const updatedRequest = await sequelize.transaction(async (t) => {
      if (title && title.trim()) request.title = title.trim();
      if (description && description.trim()) request.description = description.trim();
      request.updated_at = new Date().toISOString();
      await request.save({ transaction: t });

      if (attachment && attachment.name && attachment.base64) {
        const fileBuffer = Buffer.from(attachment.base64, 'base64');
        if (fileBuffer.length > 0) {
          await Attachment.create(
            {
              request_id: request.id,
              uploaded_by: req.user.id,
              name: attachment.name,
              file_size: fileBuffer.length,
              content: fileBuffer,
            },
            { transaction: t }
          );
        }
      }

      await AuditLog.create(
        {
          request_id: request.id,
          actor_id: req.user.id,
          old_status: 'draft',
          new_status: 'draft',
          details: '[SUCCESS][UPDATE] Conținutul ciornei a fost actualizat.',
        },
        { transaction: t }
      );

      return request;
    });

    return res.status(200).json({ request: updatedRequest });
  } catch (err) {
    next(err);
  }
});

// POST /api/requests/:id/submit (Tranziție: 'draft' -> 'submitted')
router.post('/:id/submit', requireRole('applicant'), async (req, res, next) => {
  try {
    const request = await Request.findByPk(req.params.id, {
      include: [{ model: Attachment, as: 'attachments', attributes: ['id'] }],
    });

    if (!request) {
      return res.status(404).json({ error: 'Cererea nu a fost găsită.' });
    }

    if (request.applicant_id !== req.user.id) {
      return res.status(403).json({ error: 'Acces interzis: nu poți depune cererea altui utilizator.' });
    }

    if (request.status !== 'draft') {
      return res.status(400).json({ error: 'Cererea a fost deja depusă sau procesată.' });
    }

    if (!request.attachments || request.attachments.length === 0) {
      return res.status(400).json({ error: 'Trebuie să atașezi cel puțin un document PDF înainte de depunere.' });
    }

    const submittedRequest = await sequelize.transaction(async (t) => {
      const now = new Date().toISOString();
      request.status = 'submitted';
      request.submitted_at = now;
      request.updated_at = now;
      await request.save({ transaction: t });

      await AuditLog.create(
        {
          request_id: request.id,
          actor_id: req.user.id,
          old_status: 'draft',
          new_status: 'submitted',
          details: '[SUCCESS][SUBMIT] Cererea a fost depusă oficial spre verificare.',
        },
        { transaction: t }
      );

      return request;
    });

    return res.status(200).json({ request: submittedRequest });
  } catch (err) {
    next(err);
  }
});

// =====================================================================
// ZONA R: OPERAȚII ADMINISTRATOR (Repartizare & Validare finală)
// =====================================================================

router.get('/admin/reviewers', requireRole('admin'), async (req, res, next) => {
  try {
    const reviewers = await User.findAll({
      where: { role: 'reviewer' }, attributes: ['id', 'full_name', 'email'], order: [['full_name', 'ASC']],
    });
    return res.status(200).json({ reviewers });
  } catch (err) { next(err); }
});

// POST /api/requests/:id/assign (Tranziție: 'submitted' -> 'under_review')
router.post('/:id/assign', requireRole('admin'), async (req, res, next) => {
  try {
    const { reviewer_id } = req.body;
    const reviewerId = Number(reviewer_id);
    if (!Number.isInteger(reviewerId) || reviewerId < 1) {
      return res.status(400).json({ error: 'Selectați un evaluator valid.' });
    }
    const [request, reviewer] = await Promise.all([
      Request.findByPk(req.params.id),
      User.findOne({ where: { id: reviewerId, role: 'reviewer' } }),
    ]);
    if (!request) return res.status(404).json({ error: 'Cererea nu a fost găsită.' });
    if (request.status !== 'submitted') {
      return res.status(400).json({ error: 'Doar cererile depuse pot fi repartizate.' });
    }
    if (!reviewer) return res.status(400).json({ error: 'Evaluatorul selectat nu există.' });

    const assigned = await sequelize.transaction(async (t) => {
      const now = new Date().toISOString();
      request.reviewer_id = reviewer.id;
      request.status = 'under_review';
      request.updated_at = now;
      await request.save({ transaction: t });
      await AuditLog.create({
        request_id: request.id, actor_id: req.user.id, old_status: 'submitted',
        new_status: 'under_review',
        details: `[SUCCESS][ASSIGN] Cererea a fost repartizată evaluatorului ${reviewer.full_name} (#${reviewer.id}).`,
      }, { transaction: t });
      return request;
    });
    return res.status(200).json({ request: assigned });
  } catch (err) {
    next(err);
  }
});

// POST /api/requests/:id/validate (Tranziție: 'reviewed' -> 'validated' / 'rejected')
router.post('/:id/validate', requireRole('admin'), async (req, res, next) => {
  try {
    const { decision, details } = req.body;
    const normalizedDetails = typeof details === 'string' ? details.trim() : '';
    if (!['validated', 'rejected'].includes(decision)) {
      return res.status(400).json({ error: 'Verdictul trebuie să fie validated sau rejected.' });
    }
    if (!normalizedDetails) return res.status(400).json({ error: 'Explicația verdictului final este obligatorie.' });
    const request = await Request.findByPk(req.params.id);
    if (!request) return res.status(404).json({ error: 'Cererea nu a fost găsită.' });
    if (request.status !== 'reviewed') {
      return res.status(400).json({ error: 'Doar cererile aprobate tehnic pot primi verdict final.' });
    }
    const finalized = await sequelize.transaction(async (t) => {
      const oldStatus = request.status;
      request.status = decision;
      request.updated_at = new Date().toISOString();
      await request.save({ transaction: t });
      await AuditLog.create({
        request_id: request.id, actor_id: req.user.id, old_status: oldStatus,
        new_status: decision, details: `[SUCCESS][FINAL] ${normalizedDetails}`,
      }, { transaction: t });
      return request;
    });
    return res.status(200).json({ request: finalized });
  } catch (err) {
    next(err);
  }
});

// GET /api/requests/:id/attachments/:attachmentId (vizualizare document pentru administrare)
router.get('/:id/attachments/:attachmentId', requireRole('admin'), async (req, res, next) => {
  try {
    const attachment = await Attachment.findOne({
      where: { id: req.params.attachmentId, request_id: req.params.id },
    });
    if (!attachment) return res.status(404).json({ error: 'Atașamentul nu a fost găsit.' });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(attachment.name)}`);
    return res.send(attachment.content);
  } catch (err) { next(err); }
});

// =====================================================================
// ZONA B: OPERAȚII EVALUATOR / CORECTOR (Verdict tehnic)
// =====================================================================

// POST /api/requests/:id/decide (Tranziție: 'under_review' -> 'reviewed' / 'rejected')
router.post('/:id/decide', requireRole('reviewer'), async (req, res, next) => {
  try {
    // TODO (B): Decizie tehnică cu motiv obligatoriu
    res.status(501).json({ message: 'TODO (B): Decizie evaluator' });
  } catch (err) {
    next(err);
  }
});

export default router;
