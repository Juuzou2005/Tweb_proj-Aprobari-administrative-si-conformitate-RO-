# Sistem de Aprobări Administrative și Conformitate (Tema 10 — AUD + SEC)

Aplicație web full-stack (React + Node.js/Express + Sequelize/SQLite) pentru gestionarea fluxului complet de depunere, evaluare tehnică, validare finală și auditare imutabilă a cererilor administrative.

---

### Planul și Arhitectura Aplicației

#### 1. Fluxul de lucru și stările cererilor (6 stări)
Orice cerere parcurge un flux liniar strict controlat pe roluri, fiecare tranziție fiind vizibilă în timp real pentru solicitant și înregistrată automat în jurnalul de audit:
1. **`draft` (Ciornă):** Solicitantul (`applicant`) creează cererea, completează detaliile și încarcă documentul justificativ (PDF).
2. **`submitted` (Depusă):** Solicitantul depune cererea spre procesare (din acest moment cererea devine blocată la modificare).
3. **`under_review` (În evaluare):** Administratorul (`admin`) preia cererea depusă și o repartizează unui evaluator/corector (`reviewer`).
4. **Verdictul evaluatorului (`reviewer`):**
   - **`rejected` (Respinsă):** Dacă dosarul nu îndeplinește condițiile, evaluatorul respinge cererea (cu motiv obligatoriu), iar fluxul se încheie.
   - **`reviewed` (Aprobată tehnic):** Dacă dosarul este conform, evaluatorul îl aprobă tehnic (cu explicație obligatorie) și îl trimite mai departe la administrator.
5. **`validated` (Validată final) / `rejected` (Respinsă final):** Administratorul vizualizează toate dosarele aprobate de evaluatori (`reviewed`), verifică atașamentele și decizia corectorului și emite **verdictul final**. După validare sau respingere, cererea rămâne stocată definitiv (read-only) în baza de date.

#### 2. Arhitectura Tehnică & Securitate (`AUD` + `SEC`)
- **Frontend (`frontend/`):** Single Page Application construită în React + Vite, structurată modular pe roluri (`LoginSection`, `ApplicantSection`, `ReviewerSection`, `AdminSection`).
- **Backend (`backend/`):** API RESTful în Node.js + Express, securizat prin autentificare JWT, control strict al accesului pe roluri (`requireRole`) și protecție anti-IDOR (fiecare solicitant își poate accesa exclusiv propriile cereri și atașamente).
- **Baza de date (`SQLite` + `Sequelize`):**
  - Configurată cu `PRAGMA foreign_keys = ON` și `PRAGMA journal_mode = WAL`.
  - **Tranzacționalitate (`AUD`):** Orice schimbare de stare se execută într-o tranzacție (`sequelize.transaction()`) care actualizează cererea și inserează simultan evenimentul în `audit_logs`.
  - **Imutabilitate (`AUD`):** Tabela `audit_logs` este protejată atât la nivel de API, cât și la nivel de bază de date prin triggere SQLite (`BEFORE UPDATE` și `BEFORE DELETE`), garantând că istoricul deciziilor nu poate fi modificat sau șters.

---

### For running (in order):

1. **Instalare dependențe (la prima rulare):**
   - Din `backend/`:
     ```bash
     npm install
     ```
   - Din `frontend/`:
     ```bash
     npm install
     ```

2. **Inițializare bază de date (SQLite + triggere AUD + date sintetice):**
   - Din `backend/`:
     ```bash
     node .\db\seed.js
     ```
     *(Creează fișierul `app.sqlite` cu 20 de utilizatori și 220 de cereri distribuite pe toate stările. Dacă modifici schema ulterior, șterge `app.sqlite`, `app.sqlite-wal` și `app.sqlite-shm` înainte de a rula din nou comanda.)*

3. **Pornire server Backend:**
   - Din `backend/`:
     ```bash
     npm run dev
     ```
     *(Rulează API-ul pe `http://localhost:3000`.)*

4. **Pornire interfață Frontend:**
   - Din `frontend/` (într-un terminal separat):
     ```bash
     npm run dev
     ```
     *(Rulează interfața React + Vite pe `http://localhost:5173` și redirecționează cererile `/api` către backend.)*

---

### Mod de lucru + contribuții:

Pentru a lucra în paralel fără conflicte de merge, codul este împărțit pe **3 zone de responsabilitate** (`A`, `B`, `R`), marcate prin comentarii în fișierele de backend și frontend:

| Membru | Rol în aplicație | Fișiere & Secțiuni Backend | Secțiuni Frontend (`frontend/src/App.jsx`) | Responsabilități principale |
| :--- | :--- | :--- | :--- | :--- |
| **A** | **Solicitant (`applicant`)** | • `backend/src/middleware/auth.js`<br>• `backend/src/routes/auth.routes.js`<br>• `backend/src/routes/requests.routes.js` *(ZONA A)* | • `LoginSection`<br>• `ApplicantSection` | Autentificare JWT, verificare roluri (`SEC`), creare cerere (`draft`), încărcare PDF, depunere (`submitted`), vizualizare stare și istoric propriu (anti-IDOR). |
| **B** | **Evaluator / Corector (`reviewer`)** | • `backend/src/routes/requests.routes.js` *(ZONA B)* | • `ReviewerSection` | Listare cereri cu filtrare, sortare și paginare; evaluare dosare repartizate (`under_review`); emitere verdict tehnic (`reviewed` sau `rejected`) cu motiv obligatoriu. |
| **R** | **Administrator (`admin`)** | • `backend/src/routes/requests.routes.js` *(ZONA R)*<br>• `backend/src/routes/audit.routes.js` | • `AdminSection` | Repartizare cereri către evaluatori (`submitted` $\rightarrow$ `under_review`), verificare finală dosare aprobate (`reviewed` $\rightarrow$ `validated` / `rejected`), vizualizare jurnal de audit imutabil (`AUD`). |

#### Reguli de colaborare:
- **Izolarea codului:** Fiecare membru modifică strict funcțiile/rutele din zona sa marcată (`ZONA A`, `ZONA B`, `ZONA R`).
- **Invariante AUD + SEC:** Orice tranziție de stare se execută obligatoriu într-o tranzacție (`sequelize.transaction()`) care scrie simultan și în `audit_logs`. Intrările din `audit_logs` nu se șterg și nu se modifică niciodată.