import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Target, TrendingUp, AlertTriangle, Calendar, Award, Clock, X, Maximize2 } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';

export default function NoteHistory({ user }) {
  const { noteId } = useParams();
  const navigate = useNavigate();
  const [noteTitle, setNoteTitle] = useState('Loading...');
  const [suiteGroups, setSuiteGroups] = useState([]);
  const [allAttempts, setAllAttempts] = useState([]);
  const [modalSession, setModalSession] = useState(null);
  const [expandedSession, setExpandedSession] = useState(null);



  useEffect(() => {
    // 1. Fetch note to get title
    fetch(`http://localhost:3001/api/notes/${user.id}`)
      .then(r => r.json())
      .then(notes => {
         const target = notes.find(n => n.id === noteId);
         if (target) setNoteTitle(target.title);
      });

    // 2. Fetch and filter analytics
    fetch(`http://localhost:3001/api/questions/analytics/${user.id}`)
      .then(r => r.json())
      .then(data => {
         const validAttempts = data.filter(a => a.question?.suite?.noteId === noteId);
         setAllAttempts(validAttempts);
         
         const groups = {};
         validAttempts.forEach(a => {
             const sid = a.question.suite.id;
             if (!groups[sid]) {
                 groups[sid] = {
                     suite: a.question.suite,
                     attempts: []
                 };
             }
             groups[sid].attempts.push(a);
         });
         
         const arr = Object.values(groups).sort((a,b) => new Date(b.suite.createdAt) - new Date(a.suite.createdAt));
         setSuiteGroups(arr);
      });
  }, [user.id, noteId]);

  return (
    <div className="animate-fade-in" style={{maxWidth: "900px", margin: "0 auto"}}>
      <div style={{marginBottom: "2.5rem"}}>
        <Link to="/" style={{display: "inline-flex", alignItems: "center", gap: "0.5rem", color: "var(--text-muted)", textDecoration: "none", marginBottom: "1rem"}}>
           <ArrowLeft size={16} /> Back to Dashboard
        </Link>
        <h1 style={{fontSize: "2.2rem"}}>History: {noteTitle}</h1>
        <p style={{color: "var(--text-muted)", marginTop: "0.5rem"}}>Past practice & test mode performance mapped individually per session.</p>
      </div>

      {suiteGroups.length === 0 ? (
         <div className="glass-panel" style={{padding: "3rem", textAlign: "center"}}>
            <Award size={48} color="var(--text-muted)" style={{marginBottom: "1rem", opacity: 0.5}} />
            <h3>No Exam History Found</h3>
            <p style={{color: "var(--text-muted)", marginTop: "0.5rem", marginBottom: "2rem"}}>You haven't attempted any quizzes or exams covering this note yet.</p>
            <Link to={`/practice/${noteId}`} className="btn btn-primary">
               Start A Practice Session
            </Link>
         </div>
      ) : (
         <>
         {allAttempts.length > 0 && (
            <div className="glass-panel" style={{padding: "2rem", marginBottom: "3rem", borderTop: "4px solid var(--primary)"}}>
               <h2 style={{fontSize: "1.5rem", marginBottom: "1.5rem"}}>Overall Performance Breakdown</h2>
               
               <div className="grid-3" style={{gap: "1.5rem"}}>
                  {['MCQ', 'SHORT', 'LONG'].map(type => {
                     const typeAttempts = allAttempts.filter(a => a.question?.type === type);
                     if (typeAttempts.length === 0) return null;
                     
                     const totalAttempts = typeAttempts.length;
                     const totalScore = typeAttempts.reduce((acc, curr) => acc + curr.score, 0);
                     const maxScore = totalAttempts * 25;
                     const accuracy = maxScore > 0 ? Math.round((totalScore/maxScore)*100) : 0;
                     
                     const validTimes = typeAttempts.filter(a => a.timeTaken != null);
                     const avgTime = validTimes.length ? Math.round(validTimes.reduce((acc, curr) => acc + curr.timeTaken, 0) / validTimes.length) : 0;

                     return (
                        <div key={type} style={{background: "rgba(255,255,255,0.02)", border: "1px solid var(--border)", borderRadius: "var(--radius-sm)", padding: "1.5rem"}}>
                           <h4 style={{marginBottom: "1rem", color: "var(--primary)", borderBottom: "1px solid rgba(255,255,255,0.1)", paddingBottom: "0.5rem"}}>
                              {type === 'MCQ' ? 'Objective Questions' : type === 'SHORT' ? 'Short Answers' : 'Long Essays'}
                           </h4>
                           
                           <div style={{display: "flex", justifyContent: "space-between", marginBottom: "0.5rem"}}>
                              <span style={{color: "var(--text-muted)"}}>Attempted</span>
                              <span style={{fontWeight: "bold"}}>{totalAttempts} questions</span>
                           </div>
                           <div style={{display: "flex", justifyContent: "space-between", marginBottom: "0.5rem"}}>
                              <span style={{color: "var(--text-muted)"}}>Accuracy</span>
                              <span style={{fontWeight: "bold", color: accuracy >= 70 ? "#10b981" : accuracy >= 40 ? "#f59e0b" : "#ef4444"}}>{accuracy}%</span>
                           </div>
                           <div style={{display: "flex", justifyContent: "space-between"}}>
                              <span style={{color: "var(--text-muted)"}}>Avg Time</span>
                              <span style={{fontWeight: "bold"}}>{avgTime > 0 ? `${avgTime}s` : 'N/A'}</span>
                           </div>
                        </div>
                     );
                  })}
               </div>
            </div>
         )}
         
         {suiteGroups.map((group, idx) => {
           const { suite, attempts } = group;
           
           const scoreTrends = attempts.map((a, i) => ({
              attempt: `Q${i+1}`,
              score: Math.round((a.score / 25) * 100)
           }));

           const topicMap = {};
           attempts.forEach(a => {
               const t = a.question?.topic || 'General';
               if (!topicMap[t]) topicMap[t] = { correct: 0, total: 0, name: t };
               topicMap[t].total++;
               if (a.isCorrect) topicMap[t].correct++;
           });
           
           const topicData = Object.values(topicMap).map(t => ({
               name: t.name.length > 15 ? t.name.substring(0, 15) + '...' : t.name,
               accuracy: Math.round((t.correct / t.total) * 100)
           }));

           const weakTopics = Object.values(topicMap).filter(t => (t.correct / t.total) < 0.6);

           const totalScore = attempts.reduce((acc, curr) => acc + curr.score, 0);
           const maxScore = attempts.length * 25;
           const pct = maxScore > 0 ? Math.round((totalScore/maxScore)*100) : 0;
           
           const validTimes = attempts.filter(a => a.timeTaken != null);
           const avgTime = validTimes.length 
             ? Math.round(validTimes.reduce((acc, curr) => acc + curr.timeTaken, 0) / validTimes.length) 
             : 0;

           return (
              <div key={suite.id} className="glass-panel" style={{marginBottom: "3rem", overflow: "hidden"}}>
                 {/* Session Header */}
                 <div style={{background: "rgba(15, 23, 42, 0.4)", padding: "1.5rem 2rem", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center"}}>
                    <div style={{display: "flex", alignItems: "center", gap: "1rem"}}>
                       <Calendar size={20} color="var(--primary)" />
                       <div>
                          <h3 style={{margin: 0, fontSize: "1.2rem"}}>Session {suiteGroups.length - idx}</h3>
                          <span style={{fontSize: "0.85rem", color: "var(--text-muted)"}}>{new Date(suite.createdAt).toLocaleString()}</span>
                       </div>
                    </div>
                    <div style={{display: "flex", gap: "0.5rem"}}>
                       <span className="badge">{suite.examMode || 'General'}</span>
                    </div>
                 </div>

                 {/* Session Body */}
                 <div style={{padding: "2rem"}}>
                    
                    {/* Top level metrics for this suite */}
                    <div className="grid-3" style={{gap: "1.5rem", marginBottom: "2.5rem"}}>
                       <div style={{background: "rgba(255,255,255,0.02)", border: "1px solid var(--border)", borderRadius: "var(--radius-sm)", padding: "1rem", display: "flex", alignItems: "center", gap: "1rem"}}>
                         <div style={{background: "rgba(16, 185, 129, 0.1)", padding: "0.75rem", borderRadius: "100%", color: "#10b981"}}><TrendingUp size={20} /></div>
                         <div>
                            <div style={{fontSize: "1.25rem", fontWeight: "bold"}}>{pct}%</div>
                            <div style={{fontSize: "0.8rem", color: "var(--text-muted)"}}>Overall Score</div>
                         </div>
                       </div>
                       
                       <div style={{background: "rgba(255,255,255,0.02)", border: "1px solid var(--border)", borderRadius: "var(--radius-sm)", padding: "1rem", display: "flex", alignItems: "center", gap: "1rem"}}>
                         <div style={{background: "rgba(79, 70, 229, 0.1)", padding: "0.75rem", borderRadius: "100%", color: "var(--primary)"}}><Target size={20} /></div>
                         <div>
                            <div style={{fontSize: "1.25rem", fontWeight: "bold"}}>{attempts.length}</div>
                            <div style={{fontSize: "0.8rem", color: "var(--text-muted)"}}>Attempted</div>
                         </div>
                       </div>
                       
                       <div style={{background: "rgba(255,255,255,0.02)", border: "1px solid var(--border)", borderRadius: "var(--radius-sm)", padding: "1rem", display: "flex", alignItems: "center", gap: "1rem"}}>
                         <div style={{background: "rgba(245, 158, 11, 0.1)", padding: "0.75rem", borderRadius: "100%", color: "#f59e0b"}}><Clock size={20} /></div>
                         <div>
                            <div style={{fontSize: "1.25rem", fontWeight: "bold"}}>{avgTime}s</div>
                            <div style={{fontSize: "0.8rem", color: "var(--text-muted)"}}>Avg Time/Q</div>
                         </div>
                       </div>
                    </div>

                    <div className="grid-2" style={{gap: "2rem"}}>
                       {/* Score Trends */}
                       <div>
                          <h4 style={{marginBottom: "1rem", fontSize: "1rem", color: "var(--text-main)"}}>Score Trends</h4>
                          <div style={{width: "100%", height: "200px", background: "rgba(15, 23, 42, 0.3)", borderRadius: "var(--radius-sm)", padding: "1rem 1rem 1rem 0"}}>
                             {attempts.length > 1 ? (
                                 <ResponsiveContainer>
                                    <LineChart data={scoreTrends}>
                                       <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)"/>
                                       <XAxis dataKey="attempt" stroke="var(--text-muted)" tick={{fontSize: 12}} />
                                       <YAxis stroke="var(--text-muted)" domain={[0, 100]} tick={{fontSize: 12}} />
                                       <RechartsTooltip contentStyle={{background: '#0f172a', border: '1px solid #1e293b'}} />
                                       <Line type="monotone" dataKey="score" stroke="#8b5cf6" strokeWidth={3} dot={{r: 4, fill: '#8b5cf6'}} />
                                    </LineChart>
                                 </ResponsiveContainer>
                             ) : (
                                <div style={{height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-muted)"}}>
                                   Requires multiple questions
                                </div>
                             )}
                          </div>
                       </div>

                       {/* Topic Accuracy */}
                       <div>
                          <h4 style={{marginBottom: "1rem", fontSize: "1rem", color: "var(--text-main)"}}>Topic Accuracy</h4>
                          <div style={{width: "100%", height: "200px", background: "rgba(15, 23, 42, 0.3)", borderRadius: "var(--radius-sm)", padding: "1rem 1rem 1rem 0"}}>
                             <ResponsiveContainer>
                                <BarChart data={topicData}>
                                   <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)"/>
                                   <XAxis dataKey="name" stroke="var(--text-muted)" tick={{fontSize: 11}} height={30} angle={-15} textAnchor="end" />
                                   <YAxis stroke="var(--text-muted)" domain={[0, 100]} tick={{fontSize: 12}} />
                                   <RechartsTooltip contentStyle={{background: '#0f172a', border: '1px solid #1e293b'}} cursor={{fill: 'rgba(255,255,255,0.05)'}} />
                                   <Bar dataKey="accuracy" fill="#10b981" radius={[4, 4, 0, 0]} />
                                </BarChart>
                             </ResponsiveContainer>
                          </div>
                       </div>
                    </div>
                    
                    {/* Focus Areas */}
                    {weakTopics.length > 0 && (
                       <div style={{marginTop: "2rem", padding: "1.25rem", background: "rgba(239, 68, 68, 0.05)", borderLeft: "4px solid #ef4444", borderRadius: "0 var(--radius-sm) var(--radius-sm) 0"}}>
                          <div style={{display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.75rem"}}>
                             <AlertTriangle size={18} color="#ef4444" />
                             <h4 style={{fontSize: "1rem", color: "#ef4444", margin: 0}}>Recommended Focus Areas For This Session</h4>
                          </div>
                          <div style={{display: "flex", gap: "0.5rem", flexWrap: "wrap"}}>
                             {weakTopics.map((t, i) => (
                                <span key={i} className="badge" style={{background: "rgba(239, 68, 68, 0.2)", color: "#ef4444"}}>{t.name} ({Math.round((t.correct/t.total)*100)}%)</span>
                             ))}
                          </div>
                       </div>
                    )}
                    
                    {/* View Details Button */}
                    <div style={{marginTop: "2rem", borderTop: "1px solid rgba(255,255,255,0.05)", paddingTop: "1.5rem", display: "flex", gap: "1rem", flexWrap: "wrap"}}>
                       <button onClick={() => navigate(`/practice/${noteId}?suiteId=${suite.id}`)} className="btn btn-primary" style={{flex: 1, minWidth: "200px", justifyContent: "center"}}>
                          Reattempt Quiz
                       </button>
                       <button onClick={() => setModalSession({ attempts, date: new Date(suite.createdAt).toLocaleString(), mode: suite.examMode })} className="btn btn-secondary" style={{flex: 1, minWidth: "200px", justifyContent: "center", border: "1px dashed var(--border)"}}>
                          Snapshot Detail View <Maximize2 size={16} />
                       </button>
                    </div>
                 </div>
              </div>
           );
         })}
         </>
      )}

      {/* Modal Overlay */}
      {modalSession && (
         <div style={{
            position: "fixed", top: 0, left: 0, right: 0, bottom: 0, 
            background: "rgba(10, 15, 28, 0.95)", zIndex: 100000, 
            padding: "5rem 2rem", backdropFilter: "blur(5px)", overflowY: "auto"
         }} onClick={() => setModalSession(null)}>
            <div className="glass-panel animate-fade-in" style={{
               width: "100%", maxWidth: "800px", minHeight: "min-content",
               position: "relative", padding: "3rem", margin: "0 auto"
            }} onClick={e => e.stopPropagation()}>
               <button onClick={() => setModalSession(null)} className="btn btn-secondary" style={{position: "absolute", top: "1.5rem", right: "1.5rem", padding: "0.5rem", zIndex: 10}}>
                  <X size={20} />
               </button>
               
               <h2 style={{marginBottom: "0.5rem", color: "var(--primary)"}}>Quiz Snapshot</h2>
               <p style={{color: "var(--text-muted)", marginBottom: "2rem"}}>Session taken on {modalSession.date} • {modalSession.mode || 'General'} Mode</p>

               <div style={{display: "flex", flexDirection: "column", gap: "1rem"}}>
                  {modalSession.attempts.map((attempt, idx) => {
                     let feedbackObj = null;
                     try {
                        if (attempt.feedbackRaw) feedbackObj = JSON.parse(attempt.feedbackRaw);
                     } catch (e) {}

                     return (
                        <div key={idx} style={{background: "rgba(15, 23, 42, 0.5)", border: "1px solid var(--border)", borderRadius: "12px", padding: "1.5rem", textAlign: "left"}}>
                           <div style={{display: "flex", justifyContent: "space-between", marginBottom: "1rem", alignItems: "flex-start", gap: "1rem"}}>
                              <h4 style={{fontSize: "1.1rem", margin: 0, lineHeight: "1.5", color: "white"}}>Q{idx + 1}: {attempt.question?.content}</h4>
                              <span className="badge" style={{background: attempt.isCorrect ? "rgba(16, 185, 129, 0.2)" : "rgba(239, 68, 68, 0.2)", color: attempt.isCorrect ? "#10b981" : "#ef4444", whiteSpace: "nowrap", fontSize: "0.95rem"}}>{attempt.score} / {attempt.question?.type === 'MCQ' ? Math.max(attempt.score, 1) : 25} pts</span>
                           </div>
                           
                           <div style={{marginBottom: "1.5rem", color: "var(--text-muted)", fontSize: "1rem"}}>
                              <strong style={{color: "var(--text-main)", marginRight: "0.5rem"}}>Your Answer:</strong> {attempt.answerGiven || "(No explicit answer saved)"}
                           </div>
                           
                           {feedbackObj?.expectedVsUserAnalysis && (
                              <div style={{background: "rgba(255, 255, 255, 0.05)", padding: "1rem", borderRadius: "8px", marginBottom: "1rem", fontSize: "0.95rem", lineHeight: "1.6"}}>
                                 <strong style={{color: "var(--primary)"}}>AI Analysis (Expected vs User):</strong><br/>
                                 {feedbackObj.expectedVsUserAnalysis}
                              </div>
                           )}
                           
                           {feedbackObj?.modelAnswer && (
                              <div style={{background: "rgba(16, 185, 129, 0.1)", borderLeft: "3px solid #10b981", padding: "1rem", fontSize: "0.95rem", marginBottom: "1rem"}}>
                                 <strong style={{color: "#10b981"}}>Model Expected Answer:</strong><br/>
                                 {feedbackObj.modelAnswer}
                              </div>
                           )}

                           {feedbackObj?.isMCQResult && (
                              <div style={{color: "var(--text-main)", fontSize: "0.95rem", marginBottom: "1rem"}}>
                                 {feedbackObj.positiveFeedback}
                              </div>
                           )}
                           
                           {attempt.question?.type === 'MCQ' && (
                              <div style={{background: "rgba(16, 185, 129, 0.1)", borderLeft: "3px solid #10b981", padding: "1rem", fontSize: "0.95rem", marginBottom: "1rem"}}>
                                 <strong style={{color: "#10b981"}}>Right Answer:</strong><br/>
                                 <span style={{color: "var(--text-main)"}}>{attempt.question.correctAnswer || "Not provided"}</span>
                                 {attempt.question.explanation && (
                                    <>
                                       <br/><br/>
                                       <strong style={{color: "var(--primary)"}}>Explanation:</strong><br/>
                                       <span style={{color: "var(--text-muted)"}}>{attempt.question.explanation}</span>
                                    </>
                                 )}
                              </div>
                           )}

                           {feedbackObj?.components && (
                              <div style={{marginTop: "1rem"}}>
                              <strong style={{color: "var(--text-muted)", fontSize: "0.9rem"}}>Rubric Breakdown:</strong>
                              <div className="grid-2" style={{gap: "0.5rem", marginTop: "0.5rem"}}>
                                 {Object.entries(feedbackObj.components).map(([key, score]) => (
                                    <div key={key} style={{background: "rgba(255,255,255,0.02)", padding: "0.25rem 0.75rem", borderRadius: "var(--radius-sm)", display: "flex", justifyContent: "space-between"}}>
                                       <span style={{textTransform: "capitalize", color: "var(--text-muted)", fontSize: "0.85rem"}}>{key.replace(/([A-Z])/g, ' $1').trim()}</span>
                                       <span style={{fontWeight: "bold", fontSize: "0.85rem"}}>{score}/5</span>
                                    </div>
                                 ))}
                              </div>
                              </div>
                           )}
                        </div>
                     );
                  })}
               </div>
            </div>
         </div>
      )}
    </div>
  );
}
