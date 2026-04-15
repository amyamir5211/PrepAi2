import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Link, Navigate, useNavigate } from 'react-router-dom';
import { Brain, UploadCloud, LayoutDashboard, Search, Sparkles } from 'lucide-react';

import Dashboard from './pages/Dashboard';
import UploadNotes from './pages/UploadNotes';
import Practice from './pages/Practice';
import Feedback from './pages/Feedback';
import NoteHistory from './pages/NoteHistory';
import GuideView from './pages/GuideView';

// Inner component for Navbar to strictly utilize useNavigate
function Navbar({ user }) {
  const navigate = useNavigate();
  const [askQuery, setAskQuery] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);

  const handleAskCoach = async (e) => {
     if (e.key === 'Enter' && askQuery.trim() !== '') {
        setIsGenerating(true);
        try {
           const res = await fetch('http://localhost:3001/api/notes/ask', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ userId: user.id, query: askQuery })
           });
           const data = await res.json();
           
           if (data.note) {
              setAskQuery('');
              navigate(`/guide/${data.note.id}`);
           }
        } catch (err) {
           console.error("Ask Coach Error:", err);
        } finally {
           setIsGenerating(false);
        }
     }
  };

  return (
    <nav className="navbar" style={{display: "flex", justifyContent: "space-between", alignItems: "center"}}>
      <div className="brand" onClick={() => navigate('/')} style={{cursor: "pointer"}}>
        <Brain color="#10b981" size={28} />
        PrepAI Coach
      </div>
      
      {/* Ask Coach Search Bar */}
      <div style={{flex: 1, maxWidth: "500px", margin: "0 2rem", position: "relative"}}>
         <div className="input-group" style={{position: "relative"}}>
            {isGenerating ? (
               <div className="spinner" style={{width: "16px", height: "16px", position: "absolute", left: "1rem", top: "50%", marginTop: "-8px", borderWidth: "2px"}} />
            ) : (
               <Sparkles size={16} color="var(--primary)" style={{position: "absolute", left: "1rem", top: "50%", transform: "translateY(-50%)"}} />
            )}
            <input 
               type="text" 
               className="input-field" 
               placeholder={isGenerating ? "Generating guide, please wait..." : "Ask Coach... (e.g. 'Explain Quantum Mechanics')"} 
               style={{paddingLeft: "2.75rem", background: "rgba(15, 23, 42, 0.6)", borderColor: isGenerating ? "var(--primary)" : "var(--border)", opacity: isGenerating ? 0.7 : 1}}
               value={askQuery}
               onChange={e => setAskQuery(e.target.value)}
               onKeyDown={handleAskCoach}
               disabled={isGenerating}
            />
         </div>
      </div>

      <div className="nav-links">
        <Link to="/" className="nav-item">
           <LayoutDashboard size={18} style={{display:'inline', marginRight:5, verticalAlign:'middle'}}/> Dashboard
        </Link>
        <Link to="/upload" className="nav-item">
           <UploadCloud size={18} style={{display:'inline', marginRight:5, verticalAlign:'middle'}}/> Upload Notes
        </Link>
      </div>
    </nav>
  );
}

function App() {
  const [user, setUser] = useState(null);
  
  useEffect(() => {
    fetch('http://localhost:3001/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'student@example.com' })
    })
    .then(res => res.json())
    .then(data => setUser(data.user))
    .catch(console.error);
  }, []);

  if (!user) return <div className="container" style={{display:'flex',justifyContent:'center',alignItems:'center',minHeight:'100vh'}}><div className="spinner"></div></div>;

  return (
    <BrowserRouter>
      <Navbar user={user} />
      <main className="container animate-fade-in">
        <Routes>
          <Route path="/" element={<Dashboard user={user} />} />
          <Route path="/upload" element={<UploadNotes user={user} />} />
          <Route path="/practice/:noteId" element={<Practice user={user} />} />
          <Route path="/history/:noteId" element={<NoteHistory user={user} />} />
          <Route path="/guide/:noteId" element={<GuideView user={user} />} />
          <Route path="/feedback" element={<Feedback user={user} />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}

export default App;
