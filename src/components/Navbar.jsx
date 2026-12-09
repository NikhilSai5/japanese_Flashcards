import { useState, useRef, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useVoice } from '../contexts/VoiceContext';

const NAV_ITEMS = [
  { to: '/n5', id: 'nav-n5', jp: '語彙', en: 'N5', badge: '1–25' },
  { to: '/n4', id: 'nav-n4', jp: '語彙', en: 'N4', badge: '26–50' },
  { to: '/kanji', id: 'nav-kanji', jp: '漢字', en: 'N5 Kanji' },
  { to: '/n4-kanji', id: 'nav-n4-kanji', jp: '漢字', en: 'N4 Kanji' },
  { to: '/n3-kanji', id: 'nav-n3-kanji', jp: '漢字', en: 'N3 Kanji' },
  { to: '/grammar', id: 'nav-grammar', jp: '文法', en: 'Grammar' },
];

function getActiveItem(pathname) {
  return NAV_ITEMS.find(
    (item) => pathname === item.to || pathname.startsWith(`${item.to}/`)
  );
}

export default function Navbar() {
  const { authUser, logout } = useAuth();
  const { selectedVoice, voices, voicesLoading, selectVoice, speed, changeSpeed, speak } = useVoice();
  const { pathname } = useLocation();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const settingsRef = useRef(null);
  const mobileMenuRef = useRef(null);

  const activeItem = getActiveItem(pathname);

  const handleLogout = async () => {
    setMobileMenuOpen(false);
    await logout();
  };

  const handlePreview = async (e) => {
    e.stopPropagation();
    if (isPreviewing || voices.length === 0) return;
    setIsPreviewing(true);
    try {
      await speak('こんにちは、よろしくお願いします。');
    } catch (err) {
      console.error('Preview failed:', err);
    } finally {
      setIsPreviewing(false);
    }
  };

  useEffect(() => {
    function handleClickOutside(event) {
      if (settingsRef.current && !settingsRef.current.contains(event.target)) {
        setSettingsOpen(false);
      }
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(event.target)) {
        setMobileMenuOpen(false);
      }
    }
    function handleEscape(event) {
      if (event.key === 'Escape') {
        setSettingsOpen(false);
        setMobileMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  return (
    <nav className="navbar" id="main-navbar">
    <nav className="navbar" id="main-navbar" ref={mobileMenuRef}>
      <div className="navbar-inner">
        <div className="navbar-brand">
          <h1>日本語 <span>Flash</span>cards</h1>
        </div>

        <div className="navbar-links">
          <NavLink
            to="/n5"
            className={({ isActive }) => `navbar-link ${isActive ? 'active' : ''}`}
            id="nav-n5"
          >
            <span className="navbar-link-jp">語彙</span>
            <span className="navbar-link-en">N5 <span className="navbar-level-badge">1–25</span></span>
          </NavLink>
          <NavLink
            to="/n4"
            className={({ isActive }) => `navbar-link ${isActive ? 'active' : ''}`}
            id="nav-n4"
          >
            <span className="navbar-link-jp">語彙</span>
            <span className="navbar-link-en">N4 <span className="navbar-level-badge">26–50</span></span>
          </NavLink>
          <NavLink
            to="/kanji"
            className={({ isActive }) => `navbar-link ${isActive ? 'active' : ''}`}
            id="nav-kanji"
          >
            <span className="navbar-link-jp">漢字</span>
            <span className="navbar-link-en">N5 Kanji</span>
          </NavLink>
          <NavLink
            to="/n4-kanji"
            className={({ isActive }) => `navbar-link ${isActive ? 'active' : ''}`}
            id="nav-n4-kanji"
          >
            <span className="navbar-link-jp">漢字</span>
            <span className="navbar-link-en">N4 Kanji</span>
          </NavLink>
          <NavLink
            to="/n3-kanji"
            className={({ isActive }) => `navbar-link ${isActive ? 'active' : ''}`}
            id="nav-n3-kanji"
          >
            <span className="navbar-link-jp">漢字</span>
            <span className="navbar-link-en">N3 Kanji</span>
          </NavLink>
          <NavLink
            to="/grammar"
            className={({ isActive }) => `navbar-link ${isActive ? 'active' : ''}`}
            id="nav-grammar"
          >
            <span className="navbar-link-jp">文法</span>
            <span className="navbar-link-en">Grammar</span>
          </NavLink>
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `navbar-link ${isActive ? 'active' : ''}`}
              id={item.id}
            >
              <span className="navbar-link-jp">{item.jp}</span>
              <span className="navbar-link-en">
                {item.en}
                {item.badge && <span className="navbar-level-badge"> {item.badge}</span>}
              </span>
            </NavLink>
          ))}
        </div>

        <div className="navbar-auth">
          {authUser ? (
            <>
              <span className="navbar-user">{authUser?.username || authUser?.email}</span>
              <button onClick={handleLogout} className="navbar-logout-btn" id="nav-logout">
                Logout
              </button>
            </>
          ) : (
            <NavLink to="/login" className="navbar-login-btn" id="nav-login">
              Login
            </NavLink>
          )}
        <div className="navbar-right-controls">
          <div className="navbar-auth">
            {authUser ? (
              <>
                <span className="navbar-user" title={authUser?.username || authUser?.email}>
                  {authUser?.username || authUser?.email}
                </span>
                <button onClick={handleLogout} className="navbar-logout-btn" id="nav-logout">
                  Logout
                </button>
              </>
            ) : (
              <NavLink to="/login" className="navbar-login-btn" id="nav-login">
                Login
              </NavLink>
            )}
          </div>

          <button
            type="button"
            className={`navbar-mobile-trigger ${mobileMenuOpen ? 'open' : ''}`}
            onClick={() => {
              setMobileMenuOpen((prev) => !prev);
              setSettingsOpen(false);
            }}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
            id="nav-mobile-toggle"
          >
            <span className="navbar-mobile-current">
              {activeItem ? (
                <>
                  <span className="navbar-mobile-current-jp">{activeItem.jp}</span>
                  <span>{activeItem.en}</span>
                </>
              ) : (
                <span>Menu</span>
              )}
            </span>
            <svg
              className="navbar-mobile-chevron"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {mobileMenuOpen ? (
                <>
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </>
              ) : (
                <polyline points="6 9 12 15 18 9"></polyline>
              )}
            </svg>
          </button>

          <div className="navbar-settings" ref={settingsRef}>
            <button
              className="navbar-settings-btn"
              onClick={() => setSettingsOpen(!settingsOpen)}
              onClick={() => {
                setSettingsOpen((prev) => !prev);
                setMobileMenuOpen(false);
              }}
              aria-label="Settings"
              aria-expanded={settingsOpen}
              id="nav-settings"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="3"></circle>
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
              </svg>
            </button>

            {settingsOpen && (
              <div className="navbar-settings-dropdown">
                <div className="settings-dropdown-header">
                  <span className="settings-label">TTS Voice</span>
                  <button
                    className={`settings-preview-btn${isPreviewing ? ' previewing' : ''}`}
                    onClick={handlePreview}
                    disabled={isPreviewing || voices.length === 0}
                    title="Preview selected voice"
                    aria-label="Preview voice"
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                      <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
                    </svg>
                    {isPreviewing ? 'Playing…' : 'Preview'}
                  </button>
                </div>

                <div className="settings-dropdown-options">
                  {voicesLoading ? (
                    <div className="settings-voices-loading">Loading voices…</div>
                  ) : voices.length === 0 ? (
                    <div className="settings-voices-empty">
                      No Japanese voices found.<br />
                      <small>Install a Japanese language pack in your OS settings.</small>
                    </div>
                  ) : (
                    voices.map((voice) => (
                      <button
                        key={voice.id}
                        className={`settings-voice-option ${selectedVoice === voice.id ? 'active' : ''}`}
                        onClick={() => selectVoice(voice.id)}
                        title={voice.label}
                      >
                        <span className="voice-option-gender">
                          {voice.gender === 'female' ? '♀' : voice.gender === 'male' ? '♂' : '◈'}
                        </span>
                        <span className="voice-option-name">{voice.label}</span>
                        {selectedVoice === voice.id && (
                          <svg className="voice-option-check" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="20 6 9 17 4 12"></polyline>
                          </svg>
                        )}
                      </button>
                    ))
                  )}
                </div>

                <div className="settings-dropdown-header" style={{ marginTop: '4px', borderTop: '1px solid var(--cream)' }}>
                  <span className="settings-label">Speed</span>
                  <span style={{ fontSize: '0.65rem', fontFamily: "'DM Mono', monospace", color: 'var(--muted)' }}>{speed.toFixed(1)}x</span>
                </div>
                <div className="settings-dropdown-options" style={{ padding: '8px 12px' }}>
                  <input
                    type="range"
                    min="0.5"
                    max="1.5"
                    step="0.1"
                    value={speed}
                    onChange={(e) => changeSpeed(parseFloat(e.target.value))}
                    style={{ width: '100%', cursor: 'pointer', accentColor: 'var(--ink)' }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.55rem', color: 'var(--muted)', marginTop: '4px', fontFamily: "'DM Mono', monospace" }}>
                    <span>0.5x</span>
                    <span>1.0x</span>
                    <span>1.5x</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="navbar-mobile-drawer" role="menu" aria-label="Study sections">
          <div className="navbar-mobile-grid">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => `navbar-mobile-link ${isActive ? 'active' : ''}`}
                onClick={() => setMobileMenuOpen(false)}
              >
                <span className="navbar-mobile-link-jp">{item.jp}</span>
                <span className="navbar-mobile-link-en">
                  {item.en}
                  {item.badge && <span className="navbar-level-badge"> {item.badge}</span>}
                </span>
              </NavLink>
            ))}
          </div>

          <div className="navbar-mobile-footer">
            {authUser ? (
              <>
                <span className="navbar-mobile-user" title={authUser?.username || authUser?.email}>
                  {authUser?.username || authUser?.email}
                </span>
                <button type="button" onClick={handleLogout} className="navbar-logout-btn">
                  Logout
                </button>
              </>
            ) : (
              <NavLink
                to="/login"
                className="navbar-login-btn"
                style={{ width: '100%', textAlign: 'center' }}
                onClick={() => setMobileMenuOpen(false)}
              >
                Login / Sign Up
              </NavLink>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}
