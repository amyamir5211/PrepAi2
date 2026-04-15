import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { TrendingUp, Target, PlusCircle, Clock, History, Search } from 'lucide-react';

export default function Dashboard({ user }) {
  const [notes, setNotes] = useState([]);
  const [analytics, setAnalytics] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    fetch(`http://localhost:3001/api/notes/${user.id}`)
      .then(res => res.json())
      .then(setNotes);
      
    fetch(`http://localhost:3001/api/questions/analytics/${user.id}`)
        .then(res => res.json())
        .then(setAnalytics);
  }, [user.id]);

  const totalAttempts = analytics.length;
  const avgScore = totalAttempts 
    ? (analytics.reduce((acc, curr) => acc + curr.score, 0) / (totalAttempts * 25) * 100).toFixed(1) 
    : 0;
  
  const validTimes = analytics.filter(a => a.timeTaken != null);
  const avgTime = validTimes.length 
    ? Math.round(validTimes.reduce((acc, curr) => acc + curr.timeTaken, 0) / validTimes.length) 
    : 0;

  const filteredNotes = notes.filter(n => 
    n.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
    (n.subject && n.subject.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const subjectGroups = {};
  filteredNotes.forEach(n => {
     const sub = n.subject || "General";
     if (!subjectGroups[sub]) subjectGroups[sub] = [];
     subjectGroups[sub].push(n);
  });

  return (
    <div className="animate-fade-in" style={{paddingBottom: "4rem"}}>
      <div style={{marginBottom: "2rem"}}>
        <h1>Welcome back, {user.name}! 👋</h1>
        <p style={{color: "var(--text-muted)", marginTop: "0.5rem"}}>Ready to crush your exams? Let's check your progress.</p>
      </div>

      <div className="grid-3" style={{marginBottom: "3rem"}}>
        <div className="glass-panel" style={{padding: "1.5rem", display: "flex", alignItems: "center", gap: "1rem"}}>
          <div style={{background: "rgba(16, 185, 129, 0.2)", padding: "1rem", borderRadius: "var(--radius-lg)", color: "#10b981"}}>
            <TrendingUp size={24} />
          </div>
          <div>
            <h3 style={{fontSize: "1.5rem"}}>{avgScore}%</h3>
            <p className="input-label">Average Accuracy</p>
          </div>
        </div>

        <div className="glass-panel" style={{padding: "1.5rem", display: "flex", alignItems: "center", gap: "1rem"}}>
          <div style={{background: "rgba(79, 70, 229, 0.2)", padding: "1rem", borderRadius: "var(--radius-lg)", color: "var(--primary)"}}>
            <Target size={24} />
          </div>
          <div>
            <h3 style={{fontSize: "1.5rem"}}>{totalAttempts}</h3>
            <p className="input-label">Questions Attempted</p>
          </div>
        </div>

        <div className="glass-panel" style={{padding: "1.5rem", display: "flex", alignItems: "center", gap: "1rem"}}>
          <div style={{background: "rgba(245, 158, 11, 0.2)", padding: "1rem", borderRadius: "var(--radius-lg)", color: "#f59e0b"}}>
            <Clock size={24} />
          </div>
          <div>
            <h3 style={{fontSize: "1.5rem"}}>{avgTime}s</h3>
            <p className="input-label">Avg Time per Question</p>
          </div>
        </div>
      </div>

      <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem", flexWrap: "wrap", gap: "1rem"}}>
         <h2>Your Notes Library</h2>
         <div style={{position: "relative", width: "100%", maxWidth: "300px"}}>
             <Search size={18} style={{position: "absolute", left: "1rem", top: "50%", transform: "translateY(-50%)", color: "var(--text-muted)"}}/>
             <input type="text" placeholder="Search titles or subjects..." className="input-field" style={{paddingLeft: "2.5rem"}} value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
         </div>
      </div>
      
      {Object.keys(subjectGroups).length === 0 && (
         <div className="glass-panel" style={{padding: "2rem", textAlign: "center", color: "var(--text-muted)", marginBottom: "2rem"}}>
            {searchQuery ? "No notes found matching your search." : "No notes yet. Upload some to start practicing!"}
         </div>
      )}

      {Object.keys(subjectGroups).map(subject => (
         <div key={subject} style={{marginBottom: "3rem"}}>
            <h3 style={{marginBottom: "1rem", color: "var(--text-main)", borderBottom: "1px solid var(--border)", paddingBottom: "0.5rem", opacity: 0.8}}>{subject}</h3>
            <div className="grid-2">
               {subjectGroups[subject].map(note => (
                 <div key={note.id} className="glass-panel" style={{padding: "1.5rem", display: "flex", flexDirection: "column"}}>
                   <h4 style={{fontSize: "1.2rem", marginBottom: "0.5rem"}}>
                     <Link to={`/guide/${note.id}`} style={{color: "var(--text-main)", textDecoration: "none", transition: "all 0.2s ease"}} onMouseOver={e => e.target.style.color = "var(--primary)"} onMouseOut={e => e.target.style.color = "var(--text-main)"}>
                        {note.title}
                     </Link>
                   </h4>
                   <p style={{color: "var(--text-muted)", fontSize: "0.875rem", marginBottom: "1.5rem"}}>
                     Uploaded on {new Date(note.createdAt).toLocaleDateString()}
                   </p>
                   <div style={{display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "1.5rem"}}>
                     {JSON.parse(note.topics).slice(0, 3).map((t, i) => (
                       <span key={i} className="badge">{t}</span>
                     ))}
                   </div>
                   
                   <div style={{display: "flex", gap: "1rem", marginTop: "auto"}}>
                      <Link to={`/practice/${note.id}`} className="btn btn-primary" style={{flex: 1, textAlign: "center"}}>
                        Practice Now
                      </Link>
                      <Link to={`/history/${note.id}`} className="btn btn-secondary" style={{display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem"}}>
                        <History size={18} /> History
                      </Link>
                   </div>
                 </div>
               ))}
            </div>
         </div>
      ))}

      {!searchQuery && (
          <Link to="/upload" className="glass-panel hover-glow" style={{padding: "2rem", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "150px", textDecoration: "none", color: "var(--text-muted)", border: "2px dashed var(--border)", background: "transparent"}}>
             <PlusCircle size={32} style={{marginBottom: "1rem", color: "var(--primary)"}} />
             <h4>Upload New Note Material</h4>
          </Link>
      )}
    </div>
  );
}
