import bcrypt from 'bcrypt';
import { sequelize, initDatabase } from './database.js';
import { User, Request, Attachment, AuditLog } from './models.js';

function createMinimalPdfBuffer(title, applicantName) {
  const pdfText = `%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj
4 0 obj << /Length 95 >> stream
BT /F1 14 Tf 50 700 Td (${title} - Solicitant: ${applicantName}) Tj ET
endstream endobj
5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj
xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000241 00000 n 
0000000386 00000 n 
trailer << /Size 6 /Root 1 0 R >>
startxref
456
%%EOF`;
  return Buffer.from(pdfText, 'utf8');
}

async function seed() {
  try {
    await initDatabase();

    const userCount = await User.count();
    if (userCount > 0) {
      console.log('Baza de date contine deja date. Sterge app.sqlite daca vrei re-generare.');
      process.exit(0);
    }

    await sequelize.transaction(async (t) => {
      const passwordHash = await bcrypt.hash('Parola123!', 10);

      // 1. Utilizatori sintetici (3 roluri)
      const admin = await User.create(
        {
          full_name: 'Admin Sistem',
          email: 'admin@demo.local',
          password_hash: passwordHash,
          role: 'admin',
        },
        { transaction: t }
      );

      const reviewerIds = [];
      for (let i = 1; i <= 4; i++) {
        const rev = await User.create(
          {
            full_name: `Evaluator Sintetic ${i}`,
            email: `evaluator${i}@demo.local`,
            password_hash: passwordHash,
            role: 'reviewer',
          },
          { transaction: t }
        );
        reviewerIds.push(rev.id);
      }

      const applicantIds = [];
      for (let i = 1; i <= 15; i++) {
        const appUser = await User.create(
          {
            full_name: `Solicitant Sintetic ${i}`,
            email: `solicitant${i}@demo.local`,
            password_hash: passwordHash,
            role: 'applicant',
          },
          { transaction: t }
        );
        applicantIds.push(appUser.id);
      }

      // 2. 220 cereri sintetice distribuite pe toate cele 7 stări
      const statuses = [
        'draft',
        'submitted',
        'under_review',
        'needs_clarification',
        'reviewed',
        'validated',
        'rejected',
      ];
      const subjects = [
        'Echivalare Baze de Date',
        'Echivalare Tehnologii Web',
        'Echivalare Sisteme Distribuite',
        'Avizare Mobilitate Erasmus',
        'Recunoastere Practica de Specialitate',
      ];

      for (let i = 1; i <= 220; i++) {
        const applicantId = applicantIds[i % applicantIds.length];
        const status = statuses[i % statuses.length];
        const reviewerId = [
          'under_review',
          'needs_clarification',
          'reviewed',
          'validated',
          'rejected',
        ].includes(status)
          ? reviewerIds[i % reviewerIds.length]
          : null;

        const title = `${subjects[i % subjects.length]} #${i}`;
        const description = `Solicitare sintetica nr. ${i} pentru verificarea documentelor conform regulamentului.`;
        const submittedAt = status === 'draft' ? null : new Date(Date.now() - i * 3600000).toISOString();

        const req = await Request.create(
          {
            applicant_id: applicantId,
            reviewer_id: reviewerId,
            title,
            description,
            status,
            submitted_at: submittedAt,
          },
          { transaction: t }
        );

        const pdfBuffer = createMinimalPdfBuffer(title, `Solicitant ${applicantId}`);
        await Attachment.create(
          {
            request_id: req.id,
            uploaded_by: applicantId,
            name: `dosar_cerere_${i}.pdf`,
            file_size: pdfBuffer.length,
            content: pdfBuffer,
          },
          { transaction: t }
        );

        const auditEntries = [
          {
            request_id: req.id,
            actor_id: applicantId,
            old_status: null,
            new_status: 'draft',
            details: '[SUCCESS][CREATE] Cerere creata in sistem.',
          },
        ];

        if (status !== 'draft') {
          auditEntries.push({
            request_id: req.id,
            actor_id: applicantId,
            old_status: 'draft',
            new_status: 'submitted',
            details: '[SUCCESS][SUBMIT] Cerere depusa spre verificare.',
          });
        }

        if (reviewerId) {
          auditEntries.push({
            request_id: req.id,
            actor_id: admin.id,
            old_status: 'submitted',
            new_status: 'under_review',
            details: `[SUCCESS][ASSIGN] Repartizata evaluatorului ID ${reviewerId}.`,
          });
        }

        if (status === 'needs_clarification') {
          auditEntries.push({
            request_id: req.id,
            actor_id: reviewerId,
            old_status: 'under_review',
            new_status: 'needs_clarification',
            details: '[SUCCESS][REQUEST_CLARIFICATION] Va rugam sa atasati programa analitica semnata.',
          });
        }

        if (status === 'reviewed' || status === 'validated') {
          auditEntries.push({
            request_id: req.id,
            actor_id: reviewerId,
            old_status: 'under_review',
            new_status: 'reviewed',
            details: '[SUCCESS][REVIEW] Documentatie evaluata tehnic si propusa spre validare.',
          });
        }

        if (status === 'validated') {
          auditEntries.push({
            request_id: req.id,
            actor_id: admin.id,
            old_status: 'reviewed',
            new_status: 'validated',
            details: '[SUCCESS][VALIDATE] Verdict final: cerere validata de administrator.',
          });
        }

        if (status === 'rejected') {
          auditEntries.push({
            request_id: req.id,
            actor_id: reviewerId,
            old_status: 'under_review',
            new_status: 'rejected',
            details: '[SUCCESS][REJECT] Numar insuficient de credite ECTS pentru echivalare.',
          });
        }

        await AuditLog.bulkCreate(auditEntries, { transaction: t });
      }
    });

    console.log('Seed finalizat cu succes: 20 utilizatori si 220 cereri cu PDF-uri si audit!');
    process.exit(0);
  } catch (error) {
    console.error('Eroare la rularea seed-ului:', error);
    process.exit(1);
  }
}

seed();