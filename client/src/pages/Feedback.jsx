import { useState, useEffect } from 'react';

export default function Feedback({ user }) {
  const [attempts, setAttempts] = useState([]);

  useEffect(() => {
    fetch(`http://localhost:3001/api/questions/analytics/${user.id}`)
      .then(res => res.json())
      .then(setAttempts);
  }, [user.id]);

  return (
    <div className="animate-fade-in" style={{maxWidth: "800px", margin: "0 auto"}}>
      <h1 style={{marginBottom: "2rem"}}>Detailed Feedback History</h1>
      <div style={{display: "flex", flexDirection: "column", gap: "1.5rem"}}>
        {attempts.length === 0 && <p style={{color: "var(--text-muted)"}}>No practice attempts yet.</p>}
        {attempts.map(a => {
          let fb = {};
          try { fb = JSON.parse(a.feedback); } catch(e){}
          const q = a.question || {};
          
          return (
            <div key={a.id} className="glass-panel" style={{padding: "1.5rem", borderLeft: `4px solid ${a.isCorrect ? '#10b981' : '#f59e0b'}`}}>
              <p style={{fontSize: "0.875rem", color: "var(--text-muted)", marginBottom: "0.5rem"}}>
                {new Date(a.createdAt).toLocaleDateString()} | {q.topic}
              </p>
              <h4 style={{marginBottom: "1rem"}}>{q.content}</h4>
              <p style={{marginBottom: "0.5rem"}}><strong>Your Answer:</strong> {a.answerGiven}</p>
              {fb.positiveFeedback && <p style={{color: a.isCorrect ? "#10b981" : "#f59e0b"}}>{fb.positiveFeedback}</p>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
