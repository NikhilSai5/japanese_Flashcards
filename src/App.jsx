import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './hooks/useAuth';
import Navbar from './components/Navbar';
import ProtectedApp from './components/ProtectedApp';
import N3VocabPage from './pages/N3VocabPage';
import KanjiDashboard from './pages/KanjiDashboard';
import N4KanjiDashboard from './pages/N4KanjiDashboard';
import N3KanjiDashboard from './pages/N3KanjiDashboard';
import GrammarPage from './pages/GrammarPage';
import { AuthPage } from './pages/AuthPage';

function App() {
  const { loading } = useAuth();

  if (loading) {
    return (
      <div className="loading-overlay">
        <div className="loading-title">読み込み中…</div>
        <div className="loading-subtitle">Initializing</div>
      </div>
    );
  }

  return (
    <>
      <Navbar />
      <main className="main-content">
        <Routes>
          <Route path="/" element={<Navigate to="/n5" replace />} />
          <Route path="/n5" element={<ProtectedApp levelFilter="n5" />} />
          <Route path="/n4" element={<ProtectedApp levelFilter="n4" />} />
          <Route path="/n3" element={<N3VocabPage />} />
          <Route path="/n3-vocab" element={<Navigate to="/n3" replace />} />
          <Route path="/kanji" element={<KanjiDashboard />} />
          <Route path="/n4-kanji" element={<N4KanjiDashboard />} />
          <Route path="/n3-kanji" element={<N3KanjiDashboard />} />
          <Route path="/n3-kanji/reading" element={<N3KanjiDashboard initialMode="reading" />} />
          <Route path="/n3-kanji/vocab" element={<N3KanjiDashboard initialMode="vocab" />} />
          <Route path="/grammar" element={<GrammarPage />} />
          <Route path="/login" element={<AuthPage />} />
        </Routes>
      </main>
    </>
  );
}

export default App;
