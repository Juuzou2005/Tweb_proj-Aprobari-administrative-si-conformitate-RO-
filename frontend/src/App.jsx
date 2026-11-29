import { useState } from 'react';

// =====================================================================
// ZONA A: LOGIN + DASHBOARD SOLICITANT (applicant)
// =====================================================================
function LoginSection({ onLogin }) {
  // Codul lui A pentru formularul de login
  return (
    <div>
      <h2>Autentificare</h2>
      {/* Buton rapid de test până legăm API-ul */}
      <button onClick={() => onLogin({ full_name: 'Solicitant Test', role: 'applicant' })}>
        Intră ca Solicitant (A)
      </button>
      <button onClick={() => onLogin({ full_name: 'Corector Test', role: 'reviewer' })}>
        Intră ca Corector (B)
      </button>
      <button onClick={() => onLogin({ full_name: 'Admin Test', role: 'admin' })}>
        Intră ca Admin (R)
      </button>
    </div>
  );
}

function ApplicantSection({ user }) {
  // Codul lui A: creare cerere, editare draft/clarificări, depunere, listă cereri proprii
  return (
    <div>
      <h3>Panou Solicitant — {user.full_name}</h3>
      <p>Aici lucrează A (formular cerere nouă + lista cererilor mele).</p>
    </div>
  );
}

// =====================================================================
// ZONA B: DASHBOARD CORECTOR / EVALUATOR (reviewer)
// =====================================================================
function ReviewerSection({ user }) {
  // Codul lui B: filtrare, paginare, detalii cerere, cerere clarificări, aprobare/respingere
  return (
    <div>
      <h3>Panou Corector — {user.full_name}</h3>
      <p>Aici lucrează B (evaluare cereri + decizii cu motiv).</p>
    </div>
  );
}

// =====================================================================
// ZONA R: DASHBOARD ADMINISTRATOR & AUDIT (admin)
// =====================================================================
function AdminSection({ user }) {
  // Codul lui R: repartizare cereri către corectori + jurnal audit / cronologie cerere (AUD)
  return (
    <div>
      <h3>Panou Administrator — {user.full_name}</h3>
      <p>Aici lucrează R (repartizare evaluatori + jurnal audit imutabil).</p>
    </div>
  );
}

// =====================================================================
// COMPONENTA PRINCIPALĂ (leagă zonele în funcție de rolul logat)
// =====================================================================
export default function App() {
  const [user, setUser] = useState(null);

  if (!user) {
    return <LoginSection onLogin={setUser} />;
  }

  return (
    <div style={{ padding: '20px', fontFamily: 'sans-serif' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px' }}>
        <strong>Aprobări Administrative ({user.role})</strong>
        <button onClick={() => setUser(null)}>Logout</button>
      </header>

      {user.role === 'applicant' && <ApplicantSection user={user} />}
      {user.role === 'reviewer' && <ReviewerSection user={user} />}
      {user.role === 'admin' && <AdminSection user={user} />}
    </div>
  );
}