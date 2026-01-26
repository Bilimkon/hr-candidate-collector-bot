import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3002';

interface Candidate {
  id: number;
  telegram_id: string;
  telegram_username?: string;
  position?: string;
  full_name?: string;
  phone?: string;
  address?: string;
  birth_date?: string;
  education?: string;
  work_experience?: string;
  marital_status?: string;
  family_voice_file_id?: string;
  russian_level?: string;
  english_level?: string;
  intro_video_file_id?: string;
  reference_consent?: string;
  reference_contact?: string;
  work_duration?: string;
  overtime_willing?: string;
  health_issues?: string;
  why_late?: string;
  why_steal?: string;
  why_performance_diff?: string;
  previous_salary?: string;
  expected_salary?: string;
  courses?: string;
  status: string;
  created_at: string;
}

interface Stats {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
}

export default function AdminDashboard() {
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null);
  const [filter, setFilter] = useState<string>('all');
  const navigate = useNavigate();

  const token = localStorage.getItem('admin_token');

  useEffect(() => {
    if (!token) {
      navigate('/admin');
      return;
    }
    fetchData();
  }, [token, navigate]);

  const fetchData = async () => {
    try {
      const [candidatesRes, statsRes] = await Promise.all([
        fetch(`${API_URL}/api/candidates`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API_URL}/api/stats`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      if (candidatesRes.status === 401 || statsRes.status === 401) {
        localStorage.removeItem('admin_token');
        navigate('/admin');
        return;
      }

      setCandidates(await candidatesRes.json());
      setStats(await statsRes.json());
    } catch (err) {
      console.error('Error fetching data:', err);
    } finally {
      setLoading(false);
    }
  };

  const updateStatus = async (id: number, status: string) => {
    try {
      await fetch(`${API_URL}/api/candidates/${id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status }),
      });
      fetchData();
      if (selectedCandidate?.id === id) {
        setSelectedCandidate({ ...selectedCandidate, status });
      }
    } catch (err) {
      console.error('Error updating status:', err);
    }
  };

  const deleteCandidate = async (id: number) => {
    if (!confirm("Arizani o'chirishni xohlaysizmi?")) return;

    try {
      await fetch(`${API_URL}/api/candidates/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      fetchData();
      setSelectedCandidate(null);
    } catch (err) {
      console.error('Error deleting candidate:', err);
    }
  };

  const logout = () => {
    localStorage.removeItem('admin_token');
    navigate('/admin');
  };

  const filteredCandidates = candidates.filter((c) => {
    if (filter === 'all') return true;
    return c.status === filter;
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'approved':
        return <span className="badge badge-success">Tasdiqlangan</span>;
      case 'rejected':
        return <span className="badge badge-danger">Rad etilgan</span>;
      default:
        return <span className="badge badge-warning">Kutilmoqda</span>;
    }
  };

  if (loading) {
    return <div className="admin-container"><div className="loading">Yuklanmoqda...</div></div>;
  }

  return (
    <div className="admin-container">
      <header className="admin-header">
        <h1>Admin Panel</h1>
        <button className="btn btn-secondary btn-sm" onClick={logout}>
          Chiqish
        </button>
      </header>

      {stats && (
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-number">{stats.total}</div>
            <div className="stat-label">Jami</div>
          </div>
          <div className="stat-card stat-pending">
            <div className="stat-number">{stats.pending}</div>
            <div className="stat-label">Kutilmoqda</div>
          </div>
          <div className="stat-card stat-approved">
            <div className="stat-number">{stats.approved}</div>
            <div className="stat-label">Tasdiqlangan</div>
          </div>
          <div className="stat-card stat-rejected">
            <div className="stat-number">{stats.rejected}</div>
            <div className="stat-label">Rad etilgan</div>
          </div>
        </div>
      )}

      <div className="filter-tabs">
        <button
          className={`filter-tab ${filter === 'all' ? 'active' : ''}`}
          onClick={() => setFilter('all')}
        >
          Barchasi
        </button>
        <button
          className={`filter-tab ${filter === 'pending' ? 'active' : ''}`}
          onClick={() => setFilter('pending')}
        >
          Kutilmoqda
        </button>
        <button
          className={`filter-tab ${filter === 'approved' ? 'active' : ''}`}
          onClick={() => setFilter('approved')}
        >
          Tasdiqlangan
        </button>
        <button
          className={`filter-tab ${filter === 'rejected' ? 'active' : ''}`}
          onClick={() => setFilter('rejected')}
        >
          Rad etilgan
        </button>
      </div>

      <div className="admin-content">
        <div className="candidates-list">
          <h2>Arizalar ({filteredCandidates.length})</h2>
          {filteredCandidates.length === 0 ? (
            <p className="no-data">Arizalar topilmadi</p>
          ) : (
            filteredCandidates.map((candidate) => (
              <div
                key={candidate.id}
                className={`candidate-card ${selectedCandidate?.id === candidate.id ? 'selected' : ''}`}
                onClick={() => setSelectedCandidate(candidate)}
              >
                <div className="candidate-info">
                  <div className="candidate-name">
                    {candidate.full_name || 'Ism kiritilmagan'}
                  </div>
                  <div className="candidate-meta">
                    {candidate.position} • {candidate.phone}
                  </div>
                  <div className="candidate-date">
                    {new Date(candidate.created_at).toLocaleDateString('uz-UZ')}
                  </div>
                </div>
                {getStatusBadge(candidate.status)}
              </div>
            ))
          )}
        </div>

        <div className="candidate-detail">
          {selectedCandidate ? (
            <>
              <div className="detail-header">
                <h2>{selectedCandidate.full_name || 'Ism kiritilmagan'}</h2>
                {getStatusBadge(selectedCandidate.status)}
              </div>

              <div className="detail-actions">
                <button
                  className="btn btn-success btn-sm"
                  onClick={() => updateStatus(selectedCandidate.id, 'approved')}
                  disabled={selectedCandidate.status === 'approved'}
                >
                  Tasdiqlash
                </button>
                <button
                  className="btn btn-warning btn-sm"
                  onClick={() => updateStatus(selectedCandidate.id, 'rejected')}
                  disabled={selectedCandidate.status === 'rejected'}
                >
                  Rad etish
                </button>
                <button
                  className="btn btn-danger btn-sm"
                  onClick={() => deleteCandidate(selectedCandidate.id)}
                >
                  O'chirish
                </button>
              </div>

              <div className="detail-grid">
                <DetailItem label="Telegram" value={`@${selectedCandidate.telegram_username || selectedCandidate.telegram_id}`} />
                <DetailItem label="Lavozim" value={selectedCandidate.position} />
                <DetailItem label="Telefon" value={selectedCandidate.phone} />
                <DetailItem label="Manzil" value={selectedCandidate.address} />
                <DetailItem label="Tug'ilgan kun" value={selectedCandidate.birth_date} />
                <DetailItem label="Ma'lumot" value={selectedCandidate.education} />
                <DetailItem label="Ish tajribasi" value={selectedCandidate.work_experience} />
                <DetailItem label="Oilaviy holat" value={selectedCandidate.marital_status} />
                <DetailItem label="Rus tili" value={selectedCandidate.russian_level} />
                <DetailItem label="Ingliz tili" value={selectedCandidate.english_level} />
                <DetailItem label="Tavsiya roziligi" value={selectedCandidate.reference_consent} />
                <DetailItem label="Tavsiya kontakti" value={selectedCandidate.reference_contact} />
                <DetailItem label="Ishlash muddati" value={selectedCandidate.work_duration} />
                <DetailItem label="Qo'shimcha ish" value={selectedCandidate.overtime_willing} />
                <DetailItem label="Sog'liq" value={selectedCandidate.health_issues} />
                <DetailItem label="Kechikish sababi" value={selectedCandidate.why_late} />
                <DetailItem label="O'g'irlik sababi" value={selectedCandidate.why_steal} />
                <DetailItem label="Ishlash farqi" value={selectedCandidate.why_performance_diff} />
                <DetailItem label="Oldingi maosh" value={selectedCandidate.previous_salary} />
                <DetailItem label="Kutilayotgan maosh" value={selectedCandidate.expected_salary} />
                <DetailItem label="Kurslar" value={selectedCandidate.courses} />
              </div>

              {/* Voice message - Question 9: Family info */}
              {selectedCandidate.family_voice_file_id && (
                <div className="media-section">
                  <h3>Oila haqida ovozli xabar</h3>
                  <audio
                    controls
                    src={`${API_URL}/api/media/${selectedCandidate.family_voice_file_id}?token=${token}`}
                    style={{ width: '100%' }}
                  >
                    Brauzeringiz audio elementini qo'llab-quvvatlamaydi.
                  </audio>
                </div>
              )}

              {/* Video note - Question 12: Self introduction */}
              {selectedCandidate.intro_video_file_id && (
                <div className="media-section">
                  <h3>Video taqdimot</h3>
                  <video
                    controls
                    src={`${API_URL}/api/media/${selectedCandidate.intro_video_file_id}?token=${token}`}
                    style={{ width: '100%', maxWidth: '400px', borderRadius: '50%' }}
                  >
                    Brauzeringiz video elementini qo'llab-quvvatlamaydi.
                  </video>
                </div>
              )}
            </>
          ) : (
            <div className="no-selection">
              <p>Tafsilotlarni ko'rish uchun arizani tanlang</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function DetailItem({ label, value }: { label: string; value?: string }) {
  return (
    <div className="detail-item">
      <div className="detail-label">{label}</div>
      <div className="detail-value">{value || '-'}</div>
    </div>
  );
}
