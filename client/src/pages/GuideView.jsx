import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, BookOpen, Layers, MessageSquare, Send, FileText, Sparkles } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

export default function GuideView({ user }) {
  const { noteId } = useParams();
  const [note, setNote] = useState(null);
  const [followUpQuery, setFollowUpQuery] = useState('');
  const [isAsking, setIsAsking] = useState(false);

  useEffect(() => {
    fetch(`http://localhost:3001/api/notes/${user.id}`)
      .then(res => res.json())
      .then(data => {
        const found = data.find(n => n.id === noteId);
        setNote(found);
      })
      .catch(console.error);
  }, [user.id, noteId]);

  if (!note) {
    return (
       <div className="container" style={{display:'flex',justifyContent:'center',alignItems:'center',minHeight:'70vh'}}>
          <div className="spinner"></div>
       </div>
    );
  }

  const handleFollowUp = async () => {
     if (!followUpQuery.trim() || isAsking) return;
     setIsAsking(true);
     try {
        const res = await fetch('http://localhost:3001/api/notes/followup', {
           method: 'POST',
           headers: { 'Content-Type': 'application/json' },
           body: JSON.stringify({ noteId: note.id, query: followUpQuery })
        });
        const data = await res.json();
        if (data.note) {
           setNote(data.note);
           setFollowUpQuery('');
        }
     } catch (err) {
        console.error(err);
     } finally {
        setIsAsking(false);
     }
  };

  const topics = note.topics ? JSON.parse(note.topics) : [];

  return (
    <div className="animate-fade-in" style={{maxWidth: "900px", margin: "0 auto", paddingBottom: "4rem"}}>
      <div style={{marginBottom: "2rem", display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "1rem"}}>
        <div>
           <Link to="/" style={{display: "inline-flex", alignItems: "center", gap: "0.5rem", color: "var(--text-muted)", textDecoration: "none", marginBottom: "1rem"}}>
              <ArrowLeft size={16} /> Back to Dashboard
           </Link>
           <h1 style={{fontSize: "2.5rem", marginBottom: "0.5rem", background: "linear-gradient(45deg, #10b981, #14b8a6)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent"}}>
              {note.title}
           </h1>
           <div style={{display: "flex", gap: "1rem", color: "var(--text-muted)", alignItems: "center", flexWrap: "wrap"}}>
              <span style={{display: "flex", alignItems: "center", gap: "0.5rem"}}><Layers size={16}/> {note.subject || "General"}</span>
              <span>•</span>
              {note.fileUrl ? (
                 <span style={{display: "flex", alignItems: "center", gap: "0.5rem", background: "rgba(139, 92, 246, 0.15)", color: "#c4b5fd", padding: "0.25rem 0.75rem", borderRadius: "1rem", fontSize: "0.85rem", fontWeight: "500"}}>
                    <FileText size={14} color="#c4b5fd" /> Uploaded Document
                 </span>
              ) : (
                 <span style={{display: "flex", alignItems: "center", gap: "0.5rem", background: "rgba(16, 185, 129, 0.15)", color: "#6ee7b7", padding: "0.25rem 0.75rem", borderRadius: "1rem", fontSize: "0.85rem", fontWeight: "500"}}>
                    <Sparkles size={14} color="#6ee7b7" /> AI Generated Guide
                 </span>
              )}
              <span>•</span>
              <span style={{fontSize: "0.9rem"}}>{new Date(note.createdAt).toLocaleDateString()}</span>
           </div>
        </div>
      </div>

      {topics.length > 0 && (
         <div className="glass-panel" style={{padding: "1.5rem", marginBottom: "2rem", background: "rgba(16, 185, 129, 0.05)", border: "1px solid rgba(16, 185, 129, 0.2)"}}>
            <h4 style={{marginBottom: "1rem", display: "flex", alignItems: "center", gap: "0.5rem"}}>
               <BookOpen size={18} color="#10b981"/> Key Topics Covered
            </h4>
            <div style={{display: "flex", gap: "0.5rem", flexWrap: "wrap"}}>
               {topics.map((t, idx) => (
                  <span key={idx} className="badge" style={{background: "rgba(16, 185, 129, 0.15)", color: "#10b981"}}>{t}</span>
               ))}
            </div>
         </div>
      )}

      {/* Guide Content Rendered via Markdown */}
      <div className="glass-panel markdown-body" style={{padding: "3rem", marginBottom: "2rem", lineHeight: "1.8", fontSize: "1.1rem"}}>
         <ReactMarkdown>
             {note.contentRaw}
         </ReactMarkdown>
      </div>

      {/* Follow-up Section */}
      <div className="glass-panel" style={{padding: "2rem", marginBottom: "3rem", borderLeft: "4px solid var(--primary)"}}>
         <h3 style={{marginBottom: "1rem", display: "flex", alignItems: "center", gap: "0.5rem"}}>
            <MessageSquare size={20} color="var(--primary)" /> Ask Follow-up Question
         </h3>
         <p style={{color: "var(--text-muted)", marginBottom: "1.5rem", fontSize: "0.95rem"}}>
            Need more clarification on the content above? Ask the Coach a follow-up question and the explanation will be directly appended to your guide permanently.
         </p>
         <div style={{display: "flex", gap: "1rem"}}>
            <input 
               type="text" 
               className="input-field" 
               placeholder="e.g., Can you explain the second point in more detail?"
               disabled={isAsking}
               value={followUpQuery}
               onChange={e => setFollowUpQuery(e.target.value)}
               onKeyDown={e => e.key === 'Enter' && handleFollowUp()}
               style={{flex: 1}}
            />
            <button onClick={handleFollowUp} disabled={isAsking || !followUpQuery.trim()} className="btn btn-primary" style={{display: "flex", alignItems: "center", gap: "0.5rem"}}>
               {isAsking ? <div className="spinner" style={{width: "16px", height: "16px", borderWidth: "2px"}} /> : <Send size={18} />}
               {isAsking ? "Thinking..." : "Ask Coach"}
            </button>
         </div>
      </div>

      <div style={{display: "flex", justifyContent: "center", marginTop: "3rem"}}>
         <Link to={`/practice/${note.id}`} className="btn btn-primary" style={{padding: "1.25rem 3rem", fontSize: "1.2rem", display: "flex", alignItems: "center", gap: "0.5rem", boxShadow: "0 10px 25px -5px rgba(79, 70, 229, 0.4)"}}>
            <BookOpen size={24} /> Practice Quiz on this Guide
         </Link>
      </div>
    </div>
  );
}
