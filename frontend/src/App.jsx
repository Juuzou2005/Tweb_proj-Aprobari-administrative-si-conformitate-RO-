import { useState, useEffect } from 'react';
// =====================================================================
// ZONA A: LOGIN + DASHBOARD SOLICITANT (applicant)
// =====================================================================
//for testing
//admin@demo.local
//evaluator1@demo.local
//solicitant1@demo.local
//password for all: Parola123!

function LoginSection({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || 'Eroare la autentificare.');
        return;
      }

      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      onLogin(data.user, data.token);
    } catch {
      setError('Serverul nu răspunde.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: '380px', margin: '50px auto', fontFamily: 'sans-serif' }}>
      <h2>Autentificare</h2>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          style={{ padding: '8px' }}
        />

        <div style={{ display: 'flex', gap: '6px' }}>
          <input
            type={showPassword ? 'text' : 'password'}
            placeholder="Parolă"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            style={{ flex: 1, padding: '8px' }}
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            style={{ padding: '0 12px', cursor: 'pointer' }}
          >
            {showPassword ? 'Ascunde' : 'Arată'}
          </button>
        </div>

        {error && <p style={{ color: 'crimson', margin: 0, fontSize: '14px' }}>{error}</p>}

        <button type="submit" disabled={loading} style={{ padding: '10px', cursor: 'pointer' }}>
          {loading ? 'Se conectează...' : 'Login'}
        </button>
      </form>
      
    </div>
  );
}


function ApplicantSection({ user, token }) {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Stare pentru formular (creare sau editare draft)
  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [attachment, setAttachment] = useState(null); // { name, base64 }

  // Stare pentru vizualizarea istoricului/verdictelor unei cereri
  const [selectedTimeline, setSelectedTimeline] = useState(null);
  const [timelineTitle, setTimelineTitle] = useState('');

  // 1. Încarcă cererile proprii ale solicitantului
  const fetchMyRequests = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/requests?limit=50', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Eroare la încărcarea cererilor.');
      setRequests(data.requests || data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) fetchMyRequests();
  }, [token]);

  // 2. Citire fișier PDF și conversie în Base64 pentru trimitere către backend
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) {
      setAttachment(null);
      return;
    }
    if (file.type !== 'application/pdf') {
      setError('Te rugăm să încarci doar fișiere în format PDF.');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      // Eliminăm prefixul "data:application/pdf;base64,"
      const base64String = reader.result.split(',')[1];
      setAttachment({ name: file.name, base64: base64String });
      setError('');
    };
    reader.readAsDataURL(file);
  };

  // 3. Creare cerere nouă (POST) sau actualizare ciornă existentă (PUT)
  const handleSaveDraft = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    const url = editingId ? `/api/requests/${editingId}` : '/api/requests';
    const method = editingId ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ title, description, attachment }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Eroare la salvarea cererii.');

      setSuccessMsg(editingId ? 'Ciorna a fost actualizată!' : 'Cererea a fost salvată ca ciornă (draft)!');
      resetForm();
      fetchMyRequests();
    } catch (err) {
      setError(err.message);
    }
  };

  // 4. Depunere oficială a cererii (POST /api/requests/:id/submit)
  const handleSubmitRequest = async (requestId) => {
    setError('');
    setSuccessMsg('');
    try {
      const res = await fetch(`/api/requests/${requestId}/submit`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Eroare la depunerea cererii.');

      setSuccessMsg('Cererea a fost depusă oficial spre verificare!');
      fetchMyRequests();
    } catch (err) {
      setError(err.message);
    }
  };

  // 5. Încărcare cronologie și motivul deciziilor (AUD)
  const handleViewHistory = async (reqItem) => {
    setError('');
    try {
      const res = await fetch(`/api/audit/requests/${reqItem.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Nu s-a putut încărca istoricul.');
      setSelectedTimeline(data.logs || data || []);
      setTimelineTitle(reqItem.title);
    } catch (err) {
      setError(err.message);
    }
  };

  // Populează formularul pentru editarea unui draft
  const startEditing = (reqItem) => {
    setEditingId(reqItem.id);
    setTitle(reqItem.title);
    setDescription(reqItem.description);
    setAttachment(null);
    setError('');
    setSuccessMsg('');
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setAttachment(null);
  };

  return (
    <div>
      <h3>Panou Solicitant — {user.full_name}</h3>

      {error && <div style={{ color: 'crimson', marginBottom: '12px' }}>{error}</div>}
      {successMsg && <div style={{ color: 'green', marginBottom: '12px' }}>{successMsg}</div>}

      {/* FORMULAR CREARE / EDITARE DRAFT */}
      <form
        onSubmit={handleSaveDraft}
        style={{
          border: '1px solid #ccc',
          padding: '16px',
          borderRadius: '6px',
          marginBottom: '24px',
          maxWidth: '600px',
        }}
      >
        <h4>{editingId ? `Editează ciorna #${editingId}` : 'Creează o cerere nouă'}</h4>

        <div style={{ marginBottom: '10px' }}>
          <label style={{ display: 'block', marginBottom: '4px' }}>Titlu cerere:</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="ex: Echivalare Baze de Date"
            required
            style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }}
          />
        </div>

        <div style={{ marginBottom: '10px' }}>
          <label style={{ display: 'block', marginBottom: '4px' }}>Descriere / Justificare:</label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Detalii privind solicitarea..."
            required
            style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }}
          />
        </div>

        <div style={{ marginBottom: '12px' }}>
          <label style={{ display: 'block', marginBottom: '4px' }}>
            Atașament PDF {editingId ? '(opțional, dacă vrei să adaugi alt fișier)' : '(obligatoriu înainte de depunere)'}:
          </label>
          <input type="file" accept="application/pdf" onChange={handleFileChange} />
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <button type="submit" style={{ padding: '8px 14px', cursor: 'pointer' }}>
            {editingId ? 'Salvează modificările' : 'Salvează ca ciornă (Draft)'}
          </button>
          {editingId && (
            <button type="button" onClick={resetForm} style={{ padding: '8px 14px' }}>
              Anulează editarea
            </button>
          )}
        </div>
      </form>

      {/* LISTA CERERILOR PROPRII */}
      <h4>Cererile mele ({requests.length})</h4>
      {loading ? (
        <p>Se încarcă cererile...</p>
      ) : requests.length === 0 ? (
        <p>Nu ai nicio cerere creată momentan.</p>
      ) : (
        <table border="1" cellPadding="8" style={{ borderCollapse: 'collapse', width: '100%' }}>
          <thead>
            <tr style={{ background: '#f4f4f4' }}>
              <th>ID</th>
              <th>Titlu</th>
              <th>Stare curentă</th>
              <th>Data depunerii</th>
              <th>Acțiuni</th>
            </tr>
          </thead>
          <tbody>
            {requests.map((r) => (
              <tr key={r.id}>
                <td>#{r.id}</td>
                <td>{r.title}</td>
                <td>
                  <strong>{r.status}</strong>
                </td>
                <td>{r.submitted_at ? new Date(r.submitted_at).toLocaleString('ro-RO') : 'Nedepusă'}</td>
                <td style={{ display: 'flex', gap: '6px' }}>
                  {r.status === 'draft' && (
                    <>
                      <button type="button" onClick={() => startEditing(r)}>
                        Editează
                      </button>
                      <button type="button" onClick={() => handleSubmitRequest(r.id)}>
                        Depune cererea
                      </button>
                    </>
                  )}
                  <button type="button" onClick={() => handleViewHistory(r)}>
                    Vezi istoric / verdict
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* CRONOLOGIA DECIZIILOR (AUD) */}
      {selectedTimeline && (
        <div style={{ marginTop: '20px', padding: '14px', border: '1px solid #888', background: '#fafafa' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <strong>Istoric & Decizii pentru: {timelineTitle}</strong>
            <button type="button" onClick={() => setSelectedTimeline(null)}>
              Închide
            </button>
          </div>
          <ul style={{ marginTop: '10px' }}>
            {selectedTimeline.map((log) => (
              <li key={log.id} style={{ marginBottom: '6px' }}>
                <code>{new Date(log.occurred_at).toLocaleString('ro-RO')}</code> —{' '}
                <strong>{log.new_status}</strong>: {log.details}
              </li>
            ))}
          </ul>
        </div>
      )}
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
function AdminSection({ user, token }) {
  const [requests, setRequests] = useState([]);
  const [reviewers, setReviewers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [assignments, setAssignments] = useState({});
  const [decisions, setDecisions] = useState({});
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [requestRes, reviewerRes, logRes] = await Promise.all([
        fetch('/api/requests', { headers }), fetch('/api/requests/admin/reviewers', { headers }),
        fetch('/api/audit', { headers }),
      ]);
      const [requestData, reviewerData, logData] = await Promise.all([
        requestRes.json(), reviewerRes.json(), logRes.json(),
      ]);
      if (!requestRes.ok || !reviewerRes.ok || !logRes.ok) {
        throw new Error(requestData.error || reviewerData.error || logData.error || 'Nu s-au putut încărca datele administratorului.');
      }
      setRequests(requestData.requests || []);
      setReviewers(reviewerData.reviewers || []);
      setLogs(logData.logs || []);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  useEffect(() => { loadData(); }, [token]);

  const performAction = async (id, path, body, message) => {
    setError(''); setNotice('');
    try {
      const response = await fetch(`/api/requests/${id}/${path}`, {
        method: 'POST', headers, body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Operația nu a reușit.');
      setNotice(message);
      await loadData();
    } catch (err) { setError(err.message); }
  };

  return (
    <div style={{ padding: 20, textAlign: 'left' }}>
      <h3>Panou Administrator — {user.full_name}</h3>
      <p>Repartizați cererile depuse, emiteți verdictul final și consultați jurnalul de audit.</p>
      {error && <p role="alert" style={{ color: '#b00020', margin: '12px 0' }}>{error}</p>}
      {notice && <p role="status" style={{ color: '#176b35', margin: '12px 0' }}>{notice}</p>}
      {loading ? <p>Se încarcă datele...</p> : (
        <>
          <h4>Cererile ({requests.length})</h4>
          {requests.length === 0 ? <p>Nu există cereri.</p> : (
            <div style={{ overflowX: 'auto' }}>
              <table border="1" cellPadding="8" style={{ borderCollapse: 'collapse', width: '100%' }}>
                <thead><tr style={{ background: '#f4f4f4' }}>
                  <th>ID / Titlu</th><th>Solicitant</th><th>Stare</th><th>Evaluator</th><th>Documente</th><th>Acțiune</th>
                </tr></thead>
                <tbody>{requests.filter((r) => ['submitted', 'under_review', 'reviewed', 'validated', 'rejected'].includes(r.status)).map((r) => (
                  <tr key={r.id}>
                    <td>#{r.id} — {r.title}<br /><small>{r.description}</small></td>
                    <td>{r.applicant?.full_name || `#${r.applicant_id}`}</td>
                    <td><strong>{r.status}</strong></td>
                    <td>{r.reviewer?.full_name || '—'}</td>
                    <td>{(r.attachments || []).map((a) => (
                      <div key={a.id}><a href={`/api/requests/${r.id}/attachments/${a.id}`} target="_blank" rel="noreferrer" onClick={async (e) => {
                        e.preventDefault();
                        try {
                          const response = await fetch(e.currentTarget.href, { headers: { Authorization: `Bearer ${token}` } });
                          if (!response.ok) throw new Error('Documentul nu a putut fi deschis.');
                          const blob = await response.blob(); const url = URL.createObjectURL(blob);
                          window.open(url, '_blank', 'noopener,noreferrer'); setTimeout(() => URL.revokeObjectURL(url), 60000);
                        } catch (err) { setError(err.message); }
                      }}>{a.name}</a> ({a.file_size} B)</div>
                    ))}</td>
                    <td style={{ minWidth: 210 }}>
                      {r.status === 'submitted' && <div>
                        <select aria-label={`Evaluator pentru cererea ${r.id}`} value={assignments[r.id] || ''}
                          onChange={(e) => setAssignments({ ...assignments, [r.id]: e.target.value })}>
                          <option value="">Alege evaluator</option>
                          {reviewers.map((rv) => <option key={rv.id} value={rv.id}>{rv.full_name}</option>)}
                        </select>{' '}
                        <button disabled={!assignments[r.id]} onClick={() => performAction(r.id, 'assign', { reviewer_id: assignments[r.id] }, `Cererea #${r.id} a fost repartizată.`)}>Repartizează</button>
                      </div>}
                      {r.status === 'reviewed' && <div>
                        <select aria-label={`Verdict pentru cererea ${r.id}`} value={decisions[r.id]?.decision || ''}
                          onChange={(e) => setDecisions({ ...decisions, [r.id]: { ...decisions[r.id], decision: e.target.value } })}>
                          <option value="">Alege verdict</option><option value="validated">Validează</option><option value="rejected">Respinge</option>
                        </select>
                        <textarea aria-label={`Explicație verdict cererea ${r.id}`} placeholder="Explicație obligatorie" rows="2"
                          value={decisions[r.id]?.details || ''} onChange={(e) => setDecisions({ ...decisions, [r.id]: { ...decisions[r.id], details: e.target.value } })} />
                        <button disabled={!decisions[r.id]?.decision || !decisions[r.id]?.details?.trim()}
                          onClick={() => performAction(r.id, 'validate', decisions[r.id], `Verdictul final pentru cererea #${r.id} a fost salvat.`)}>Emite verdict</button>
                      </div>}
                      {!['submitted', 'reviewed'].includes(r.status) && '—'}
                    </td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
          <h4 style={{ marginTop: 28 }}>Jurnal audit ({logs.length})</h4>
          {logs.length === 0 ? <p>Nu există evenimente de audit.</p> : <div style={{ maxHeight: 420, overflowY: 'auto' }}>
            <table border="1" cellPadding="8" style={{ borderCollapse: 'collapse', width: '100%' }}>
              <thead><tr style={{ background: '#f4f4f4' }}><th>Data</th><th>Cerere</th><th>Actor</th><th>Tranziție</th><th>Detalii</th></tr></thead>
              <tbody>{logs.map((log) => <tr key={log.id}>
                <td>{new Date(log.occurred_at).toLocaleString('ro-RO')}</td><td>{log.request_id ? `#${log.request_id}` : '—'}</td>
                <td>{log.actor?.full_name || `#${log.actor_id}`} ({log.actor?.role || '—'})</td>
                <td>{log.old_status || '—'} → {log.new_status || '—'}</td><td>{log.details}</td>
              </tr>)}</tbody>
            </table>
          </div>}
        </>
      )}
    </div>
  );
}


// =====================================================================
// COMPONENTA PRINCIPALĂ (leagă zonele în funcție de rolul logat)
// =====================================================================
export default function App() {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('user');
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem('token') || '');

  const handleLogin = (loggedUser, jwtToken) => {
    setUser(loggedUser);
    setToken(jwtToken);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    setToken('');
  };

  if (!user) {
    return <LoginSection onLogin={handleLogin} />;
  }

  return (
    <div style={{ padding: '20px', fontFamily: 'sans-serif' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px' }}>
        <strong>Aprobări Administrative ({user.role} — {user.full_name})</strong>
        <button onClick={handleLogout}>Logout</button>
      </header>

      {user.role === 'applicant' && <ApplicantSection user={user} token={token} />}
      {user.role === 'reviewer' && <ReviewerSection user={user} token={token} />}
      {user.role === 'admin' && <AdminSection user={user} token={token} />}
    </div>
  );
}
