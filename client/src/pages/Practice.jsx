import { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { BrainCircuit, CheckSquare, Edit3, ArrowRight, ArrowLeft, Award, BarChart2, Clock } from 'lucide-react';

export default function Practice({ user }) {
  const { noteId } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const suiteId = searchParams.get('suiteId');
  const [isReattemptSession, setIsReattemptSession] = useState(false);

  const [loading, setLoading] = useState(false);
  const [questions, setQuestions] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  
  // Session tracking
  const [sessionResults, setSessionResults] = useState([]);
  
  // Quiz config
  const [difficulty, setDifficulty] = useState('MEDIUM');
  const [type, setType] = useState('MCQ');
  const [examMode, setExamMode] = useState('General');
  const [numQ, setNumQ] = useState(3);
  const [sessionMode, setSessionMode] = useState('Practice'); // 'Practice' or 'Test'
  
  // Answering state
  const [answer, setAnswer] = useState('');
  const [answerFile, setAnswerFile] = useState(null);
  const [evaluating, setEvaluating] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [startTime, setStartTime] = useState(Date.now());
  const [timeLeft, setTimeLeft] = useState(-1);

  const [submittingExam, setSubmittingExam] = useState(false);

  useEffect(() => {
     if (suiteId && questions.length === 0 && !loading && !isReattemptSession) {
         const startReattemptPractice = async () => {
             setLoading(true);
             setSessionResults([]);
             try {
                const res = await fetch(`http://localhost:3001/api/questions/suite/${suiteId}`);
                const data = await res.json();
                if(data.questions && data.questions.length > 0) {
                   setQuestions(data.questions);
                   setIsReattemptSession(true);
                   setExamMode(data.suite?.examMode || 'General');
                   setType(data.questions[0].type || 'MCQ');
                   setSessionMode('Practice'); // Force practice mode for interactive review
                   setStartTime(Date.now());
                   setTimeLeft(-1);
                }
             } catch(e) {
                console.error(e);
             }
             setLoading(false);
         };
         startReattemptPractice();
     }
  }, [suiteId, questions.length, loading, isReattemptSession]);

  useEffect(() => {
     let timer;
     if (timeLeft > 0 && !submittingExam && currentIndex < questions.length) {
         timer = setInterval(() => {
             setTimeLeft(prev => {
                if (prev <= 1) {
                   clearInterval(timer);
                   return 0; // Trigger auto submit
                }
                return prev - 1;
             });
         }, 1000);
     } else if (timeLeft === 0 && !submittingExam && currentIndex < questions.length) {
         // Auto submit
         saveAndNextOrSubmit(true);
     }
     return () => clearInterval(timer);
  }, [timeLeft, submittingExam, currentIndex, questions.length]);

  const startPractice = async () => {
    setLoading(true);
    setSessionResults([]);
    try {
      const res = await fetch('http://localhost:3001/api/questions/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ noteId, userId: user.id, numQuestions: numQ, difficulty, questionType: type, examMode })
      });
      const data = await res.json();
      if(data.questions) {
         setQuestions(data.questions);
         setStartTime(Date.now());
         if (type === 'MCQ' && sessionMode === 'Test') {
             const timePerQ = difficulty === 'EASY' ? 30 : difficulty === 'MEDIUM' ? 45 : 60;
             setTimeLeft(numQ * timePerQ);
         } else {
             setTimeLeft(-1);
         }
      }
    } catch(e) {
      console.error(e);
    }
    setLoading(false);
  };

  const submitAnswer = async () => {
    if(!answer && !answerFile) return;
    setEvaluating(true);
    const timeTaken = Math.floor((Date.now() - startTime) / 1000);
    const formData = new FormData();
    formData.append('questionId', questions[currentIndex].id);
    formData.append('userId', user.id);
    formData.append('timeTaken', timeTaken);
    formData.append('isReattempt', isReattemptSession);
    if(answerFile) {
        formData.append('document', answerFile);
    } else {
        formData.append('answerGiven', answer);
    }

    try {
      const res = await fetch('http://localhost:3001/api/questions/evaluate', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if(data.extractedText) setAnswer(data.extractedText);
      setFeedback(data.feedback);
      
      const newResult = {
        question: questions[currentIndex],
        givenAnswer: data.extractedText || answer,
        answerFile: answerFile,
        isCorrect: data.attempt?.isCorrect || false,
        score: data.feedback?.totalScore || 0,
        feedback: data.feedback
      };
      
      setSessionResults(prev => {
         const arr = [...prev];
         arr[currentIndex] = newResult;
         return arr;
      });
      
    } catch(e) { console.error(e); }
    setEvaluating(false);
  };

  const saveAndNextOrSubmit = async (forceSubmit = false) => {
      const isForced = forceSubmit === true; // ensure boolean
      if(!answer && !answerFile && !isForced) return;
      
      const timeTaken = Math.floor((Date.now() - startTime) / 1000);
      const newResult = {
        question: questions[currentIndex],
        givenAnswer: answer || (isForced ? "Time Expired" : ""),
        answerFile: answerFile,
        timeTaken: timeTaken,
        isCorrect: false,
        score: 0,
        feedback: null
      };

      const currentArr = [...sessionResults];
      currentArr[currentIndex] = newResult;
      setSessionResults(currentArr);

      if (!isForced && currentIndex + 1 < questions.length) {
         setCurrentIndex(c => c + 1);
         setStartTime(Date.now());
         const existingResult = currentArr[currentIndex + 1];
         if (existingResult) {
            setAnswer(existingResult.givenAnswer);
            setAnswerFile(existingResult.answerFile);
         } else {
            setAnswer('');
            setAnswerFile(null);
         }
      } else {
         // Submit entire exam for batch evaluation
         setSubmittingExam(true);
         const evaluatedResults = [...currentArr];
         
         for (let i = 0; i < evaluatedResults.length; i++) {
             const item = evaluatedResults[i];
             if (item && !item.feedback) { // only evaluate if feedback is null
                 const formData = new FormData();
                 formData.append('questionId', item.question.id);
                 formData.append('userId', user.id);
                 formData.append('timeTaken', item.timeTaken);
                 formData.append('isReattempt', isReattemptSession);
                 if (item.answerFile) {
                     formData.append('document', item.answerFile);
                 } else {
                     formData.append('answerGiven', item.givenAnswer);
                 }

                 try {
                     const res = await fetch('http://localhost:3001/api/questions/evaluate', {
                         method: 'POST',
                         body: formData
                     });
                     const data = await res.json();
                     item.isCorrect = data.attempt?.isCorrect || false;
                     item.score = data.feedback?.totalScore || 0;
                     item.feedback = data.feedback;
                     if (data.extractedText) item.givenAnswer = data.extractedText;
                 } catch (e) {
                     console.error("Batch eval error", e);
                 }
             }
         }
         
         setSessionResults(evaluatedResults);
         setSubmittingExam(false);
         setCurrentIndex(questions.length); // Trigger finished screen
      }
  };

  const nextQuestion = () => {
    setCurrentIndex(c => c + 1);
    setStartTime(Date.now());
    const existingResult = sessionResults[currentIndex + 1];
    if (existingResult) {
      setAnswer(existingResult.givenAnswer);
      setFeedback(existingResult.feedback);
      setAnswerFile(existingResult.answerFile || null);
    } else {
      setAnswer('');
      setAnswerFile(null);
      setFeedback(null);
    }
  };

  const prevQuestion = () => {
    if (currentIndex > 0) {
      setCurrentIndex(c => c - 1);
      const prevResult = sessionResults[currentIndex - 1];
      if (prevResult) {
        setAnswer(prevResult.givenAnswer);
        setFeedback(prevResult.feedback);
        setAnswerFile(prevResult.answerFile || null);
      } else {
        setAnswer('');
        setAnswerFile(null);
        setFeedback(null);
      }
    }
  };

  const reattemptQuestion = () => {
    setAnswer('');
    setAnswerFile(null);
    setFeedback(null);
    setStartTime(Date.now());
    setSessionResults(prev => {
        const arr = [...prev];
        arr[currentIndex] = null; // clear attempt score
        return arr;
    });
  };

  const resetQuiz = () => {
    setQuestions([]);
    setCurrentIndex(0);
    setSessionResults([]);
    setAnswer('');
    setAnswerFile(null);
    setFeedback(null);
    setTimeLeft(-1);
    setSubmittingExam(false);
  };

  if (loading) {
     return (
       <div className="container" style={{display:'flex',justifyContent:'center',alignItems:'center',minHeight:'70vh'}}>
          <div className="spinner"></div>
       </div>
     );
  }

  if (questions.length === 0) {
    return (
      <div className="animate-fade-in" style={{maxWidth: "600px", margin: "2rem auto"}}>
        <div className="glass-panel" style={{padding: "2.5rem"}}>
          <div style={{textAlign: "center", marginBottom: "2rem"}}>
            <BrainCircuit size={48} color="var(--primary)" style={{marginBottom: "1rem"}}/>
            <h2>Configure Your Practice Session</h2>
          </div>
          
          <div className="input-group">
            <label className="input-label">Number of Questions</label>
            <input 
              type="number" 
              className="input-field" 
              min="1" max="15"
              value={numQ} 
              onChange={e => setNumQ(parseInt(e.target.value) || 1)} 
            />
          </div>

          <div className="input-group" style={{marginTop: "1.5rem"}}>
            <label className="input-label">Session Mode</label>
            <div style={{display: "flex", gap: "1rem"}}>
              {['Practice', 'Test'].map(m => (
                <button 
                  key={m} type="button" 
                  className={`btn ${sessionMode === m ? 'btn-primary' : 'btn-secondary'}`}
                  style={{flex: 1}}
                  onClick={() => setSessionMode(m)}
                >
                  {m} Mode
                </button>
              ))}
            </div>
            <p style={{fontSize: "0.85rem", color: "var(--text-muted)", marginTop: "0.5rem"}}>
              {sessionMode === 'Practice' ? 'Immediate grading and feedback after every question.' : 'Save answers and evaluate everything collectively at the end of the exam.'}
            </p>
          </div>

          <div className="input-group" style={{marginTop: "1.5rem"}}>
            <label className="input-label">Exam Mode</label>
            <select className="input-field" value={examMode} onChange={e => setExamMode(e.target.value)}>
              <option value="General">General</option>
              <option value="UPSC">UPSC</option>
              <option value="JEE">JEE</option>
              <option value="NEET">NEET</option>
            </select>
          </div>
          
          <div className="input-group" style={{marginTop: "1.5rem"}}>
            <label className="input-label">Question Type</label>
            <select className="input-field" value={type} onChange={e => setType(e.target.value)}>
              <option value="MCQ">Objective Questions (Multiple Choice)</option>
              <option value="SHORT">Short Answers</option>
              <option value="LONG">Essay Type (Long Descriptive)</option>
            </select>
          </div>
          
          <div className="input-group" style={{marginTop: "1.5rem"}}>
            <label className="input-label">Difficulty</label>
            <div style={{display: "flex", gap: "1rem"}}>
              {['EASY', 'MEDIUM', 'HARD'].map(d => (
                <button 
                  key={d} type="button" 
                  className={`btn ${difficulty === d ? 'btn-primary' : 'btn-secondary'}`}
                  style={{flex: 1}}
                  onClick={() => setDifficulty(d)}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <button onClick={startPractice} className="btn btn-primary" style={{width: "100%", marginTop: "2rem"}} disabled={loading}>
            {loading ? <div className="spinner"></div> : "Generate Questions"}
          </button>
        </div>
      </div>
    );
  }

  if (submittingExam) {
     return (
        <div className="animate-fade-in" style={{maxWidth: "700px", margin: "4rem auto", textAlign: "center"}}>
           <div className="glass-panel" style={{padding: "4rem"}}>
              <div className="spinner" style={{width: "48px", height: "48px", margin: "0 auto 2rem auto", borderTopColor: "var(--primary)"}}></div>
              <h2>Evaluating Your Exam...</h2>
              <p style={{color: "var(--text-muted)", marginTop: "1rem"}}>Our AI is reviewing your answers and preparing detailed feedback. Depending on the length, this may take a few moments...</p>
           </div>
        </div>
     );
  }

  // Check if session is finished
  if (currentIndex >= questions.length && questions.length > 0) {
     const validAttempts = sessionResults.filter(r => r !== null && r !== undefined);
     const totalAttempted = validAttempts.length;
     const totalCorrect = validAttempts.filter(r => r.isCorrect).length;
     const accuracy = totalAttempted > 0 ? Math.round((totalCorrect / totalAttempted) * 100) : 0;
     const totalScore = validAttempts.reduce((acc, curr) => acc + curr.score, 0);
     const totalMaxScore = totalAttempted * 25;
     
     return (
        <div className="animate-fade-in" style={{maxWidth: "800px", margin: "2rem auto"}}>
           <div className="glass-panel" style={{padding: "3rem", textAlign: "center"}}>
             <BarChart2 size={56} color="var(--primary)" style={{marginBottom: "1.5rem"}} />
             <h1 style={{marginBottom: "0.5rem"}}>Quiz Finished!</h1>
             <p style={{color: "var(--text-muted)", marginBottom: "3rem"}}>Here is your comprehensive evaluation report.</p>
             
             <div className="grid-2" style={{gap: "1.5rem", marginBottom: "2.5rem"}}>
               <div style={{background: "rgba(15, 23, 42, 0.5)", padding: "1.5rem", borderRadius: "12px", border: "1px solid var(--border)"}}>
                  <div style={{fontSize: "2rem", fontWeight: "bold", color: "white"}}>{accuracy}%</div>
                  <div style={{color: "var(--text-muted)", marginTop: "0.5rem"}}>Accuracy</div>
               </div>
               <div style={{background: "rgba(15, 23, 42, 0.5)", padding: "1.5rem", borderRadius: "12px", border: "1px solid var(--border)"}}>
                  <div style={{fontSize: "2rem", fontWeight: "bold", color: "#10b981"}}>{totalCorrect} / {totalAttempted}</div>
                  <div style={{color: "var(--text-muted)", marginTop: "0.5rem"}}>Correct Responses</div>
               </div>
               <div style={{background: "rgba(15, 23, 42, 0.5)", padding: "1.5rem", borderRadius: "12px", gridColumn: "span 2", border: "1px solid var(--border)"}}>
                  <div style={{fontSize: "2.5rem", fontWeight: "bold", color: "var(--primary)"}}>{totalScore} <span style={{fontSize:"1.2rem", color:"var(--text-muted)"}}>pts / {totalMaxScore}</span></div>
                  <div style={{color: "var(--text-muted)", marginTop: "0.5rem"}}>Overall Score</div>
               </div>
             </div>
             
             <h3 style={{marginBottom: "1.5rem", textAlign: "left"}}>Detailed Question Review</h3>
             <div style={{display: "flex", flexDirection: "column", gap: "1rem", marginBottom: "2.5rem"}}>
                {validAttempts.map((attempt, idx) => (
                   <div key={idx} style={{background: "rgba(15, 23, 42, 0.5)", border: "1px solid var(--border)", borderRadius: "12px", padding: "1.5rem", textAlign: "left"}}>
                      <div style={{display: "flex", justifyContent: "space-between", marginBottom: "1rem", alignItems: "flex-start", gap: "1rem"}}>
                         <h4 style={{fontSize: "1.1rem", margin: 0, lineHeight: "1.5"}}>Q{idx + 1}: {attempt.question.content}</h4>
                         <span className="badge" style={{background: attempt.isCorrect ? "rgba(16, 185, 129, 0.2)" : "rgba(239, 68, 68, 0.2)", color: attempt.isCorrect ? "#10b981" : "#ef4444", whiteSpace: "nowrap"}}>{attempt.score} / 25 pts</span>
                      </div>
                      
                      <div style={{marginBottom: "1.5rem", color: "var(--text-muted)"}}>
                         <strong>Your Answer:</strong> {attempt.givenAnswer || "(Uploaded File Pending Transcription)"}
                      </div>
                      
                      {attempt.feedback?.expectedVsUserAnalysis && (
                         <div style={{background: "rgba(255, 255, 255, 0.05)", padding: "1rem", borderRadius: "8px", marginBottom: "1rem", fontSize: "0.95rem", lineHeight: "1.5"}}>
                            <strong style={{color: "var(--primary)"}}>AI Analysis (Expected vs User):</strong><br/>
                            {attempt.feedback.expectedVsUserAnalysis}
                         </div>
                      )}
                      
                      {attempt.feedback?.modelAnswer && (
                         <div style={{background: "rgba(16, 185, 129, 0.1)", borderLeft: "3px solid #10b981", padding: "1rem", fontSize: "0.95rem", marginBottom: "1rem"}}>
                            <strong style={{color: "#10b981"}}>Model Expected Answer:</strong><br/>
                            {attempt.feedback.modelAnswer}
                         </div>
                      )}

                      {attempt.feedback?.isMCQResult && (
                         <div style={{color: "var(--text-main)", fontSize: "0.95rem", marginBottom: "1rem"}}>
                            {attempt.feedback.positiveFeedback}
                         </div>
                      )}

                      {attempt.feedback?.components && (
                        <div style={{marginTop: "1rem"}}>
                          <strong style={{color: "var(--text-muted)"}}>Rubric Breakdown:</strong>
                          <div className="grid-2" style={{gap: "0.5rem", marginTop: "0.5rem"}}>
                            {Object.entries(attempt.feedback.components).map(([key, score]) => (
                               <div key={key} style={{background: "rgba(255,255,255,0.02)", padding: "0.25rem 0.75rem", borderRadius: "var(--radius-sm)", display: "flex", justifyContent: "space-between"}}>
                                 <span style={{textTransform: "capitalize", color: "var(--text-muted)", fontSize: "0.85rem"}}>{key.replace(/([A-Z])/g, ' $1').trim()}</span>
                                 <span style={{fontWeight: "bold", fontSize: "0.85rem"}}>{score}/5</span>
                               </div>
                            ))}
                          </div>
                        </div>
                      )}
                   </div>
                ))}
             </div>
             
             <div style={{display: "flex", gap: "1rem", justifyContent: "center", flexWrap: "wrap"}}>
                {!isReattemptSession && (
                   <button onClick={resetQuiz} className="btn btn-secondary" style={{padding: "1rem 2.5rem", fontSize: "1.1rem"}}>
                      Configure New Quiz
                   </button>
                )}
                <button onClick={() => isReattemptSession ? navigate(`/history/${noteId}`) : navigate('/')} className="btn btn-primary" style={{padding: "1rem 2.5rem", fontSize: "1.1rem"}}>
                   {isReattemptSession ? "Return to History" : "Back to Dashboard"}
                </button>
             </div>
           </div>
        </div>
     );
  }

  const q = questions[currentIndex];
  let options = [];
  try { if (q.options) options = JSON.parse(q.options); } catch(e){}

  return (
    <div className="animate-fade-in" style={{maxWidth: "800px", margin: "0 auto"}}>
      <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "2rem"}}>
        <div style={{display: "flex", alignItems: "center", gap: "1rem"}}>
           <span className={`badge badge-${q.difficulty.toLowerCase()}`}>{q.difficulty}</span>
           <span className="badge">{q.topic}</span>
        </div>
        <div style={{display: "flex", alignItems: "center", gap: "1.5rem"}}>
           {isReattemptSession && (
              <button onClick={() => navigate(`/history/${noteId}`)} className="btn btn-secondary" style={{padding: "0.4rem 0.8rem", fontSize: "0.85rem", border: "1px dashed var(--border)"}}>
                 <ArrowLeft size={14} style={{marginRight: "0.5rem"}}/> Exit to History
              </button>
           )}
           <span style={{color: "var(--text-muted)", fontWeight: "500"}}>Question {currentIndex + 1} of {questions.length} | {sessionMode} Mode</span>
           {timeLeft > 0 && (
              <span className="badge" style={{background: "var(--foreground)", color: "var(--text-main)", display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "1rem", border: "1px solid var(--border)"}}>
                 <Clock size={16} /> 
                 {Math.floor(timeLeft / 60).toString().padStart(2, '0')}:{(timeLeft % 60).toString().padStart(2, '0')}
              </span>
           )}
        </div>
      </div>

      <div className="glass-panel" style={{padding: "2.5rem", marginBottom: "2rem"}}>
        <h3 style={{fontSize: "1.25rem", lineHeight: "1.6", marginBottom: "2rem"}}>{q.content}</h3>
        
        {/* Render Options regardless of feedback */}
        {q.type === 'MCQ' && options && options.length > 0 ? (
          <div style={{display: "flex", flexDirection: "column", gap: "1rem"}}>
            {options.map((opt, i) => {
               let bg = "";
               let border = answer === opt ? "var(--primary)" : "";
               
               if (feedback && feedback.isMCQResult) {
                  const normOpt = opt.toLowerCase().trim();
                  const normAns = answer.toLowerCase().trim();
                  const normCorrect = q.correctAnswer.toLowerCase().trim();
                  
                  const isOptCorrect = (normOpt === normCorrect) || normOpt.startsWith(normCorrect) || normOpt.startsWith(normCorrect + ')') || normCorrect.startsWith(normOpt);
                  const UserChoseOpt = normOpt === normAns;

                  border = ""; // Reset
                  if (isOptCorrect) {
                     bg = "rgba(16, 185, 129, 0.2)"; // Always highlight correct option green
                     border = "#10b981";
                  } else if (UserChoseOpt) {
                     bg = "rgba(239, 68, 68, 0.2)"; // Highlight user's wrong choice red
                     border = "#ef4444";
                  }
               }
               return (
                 <button 
                   key={i} 
                   className={`btn btn-secondary ${answer === opt && !bg ? 'active' : ''}`} 
                   style={{
                     justifyContent: "flex-start", 
                     textAlign: "left", 
                     padding: "1rem", 
                     borderColor: border, 
                     background: bg, 
                     color: bg ? "white" : undefined,
                     opacity: (feedback && answer !== opt && !border) ? 0.6 : 1
                   }}
                   onClick={() => !feedback && setAnswer(opt)}
                   disabled={!!feedback}
                 >
                   <span style={{fontWeight: "bold", marginRight: "0.5rem", color: bg ? "white" : "var(--primary)"}}>{i + 1}.</span> 
                   <span>{opt.replace(/^[A-D\d][\.\)]\s*/i, '')}</span>
                 </button>
               );
            })}
          </div>
        ) : (
          <>
            <textarea 
              className="input-field" 
              value={answer} 
              onChange={e => setAnswer(e.target.value)}
              placeholder="Type your answer here..."
              style={{width: "100%", minHeight: "200px", marginBottom: "1rem"}}
              disabled={!!feedback || !!answerFile}
            />
            <div style={{display: "flex", gap: "1rem", alignItems: "center"}}>
              <label className="btn btn-secondary" style={{cursor: "pointer"}}>
                 Upload Image/PDF Answer
                 <input type="file" style={{display: "none"}} onChange={e => {setAnswerFile(e.target.files[0]); setAnswer(e.target.files[0].name);}} disabled={!!feedback} />
              </label>
              {answerFile && <span style={{fontSize: "0.9rem", color: "var(--text-muted)"}}>Attached: {answerFile.name} <button onClick={() => {setAnswerFile(null); setAnswer('');}} style={{background:"none", border:"none", color:"#ef4444", cursor:"pointer", marginLeft:"0.5rem"}}>Remove</button></span>}
            </div>
          </>
        )}

        {!feedback ? (
           <div style={{display: "flex", gap: "1rem", marginTop: "2rem"}}>
             {currentIndex > 0 && (
                <button onClick={prevQuestion} className="btn btn-secondary">
                  <ArrowLeft size={18} /> Previous
                </button>
             )}
             
             {sessionMode === 'Practice' ? (
                <button onClick={submitAnswer} className="btn btn-primary" style={{marginLeft: "auto"}} disabled={(!answer && !answerFile) || evaluating}>
                  {evaluating ? <><div className="spinner"></div> Evaluating...</> : <><CheckSquare size={18} /> Submit Answer</>}
                </button>
             ) : (
                <button onClick={saveAndNextOrSubmit} className="btn btn-primary" style={{marginLeft: "auto"}} disabled={!answer && !answerFile}>
                  {currentIndex + 1 < questions.length ? "Save & Next" : "Submit Exam"} <ArrowRight size={18} />
                </button>
             )}
           </div>
        ) : (
           <div className="animate-fade-in" style={{background: "rgba(15, 23, 42, 0.5)", padding: "1.5rem", borderRadius: "var(--radius-md)", marginTop: "2rem"}}>
              <div style={{display: "flex", alignItems: "center", gap: "1rem", marginBottom: "1rem"}}>
                <Award size={32} color={feedback.totalScore > 15 || feedback.isMCQResult && feedback.totalScore > 0 ? "#10b981" : "#f59e0b"} />
                <div>
                  <h3 style={{margin: 0}}>Score: {feedback.totalScore} {feedback.isMCQResult ? '' : '/ 25'}</h3>
                  <p style={{color: "var(--text-muted)", margin: 0}}>{feedback.positiveFeedback}</p>
                </div>
              </div>
              
              {!feedback.isMCQResult && feedback.components && (
                <div style={{marginTop: "1.5rem"}}>
                  <h4 style={{marginBottom: "0.5rem", color: "var(--primary)"}}>Breakdown</h4>
                  <div className="grid-2" style={{gap: "0.5rem"}}>
                    {Object.entries(feedback.components).map(([key, score]) => (
                       <div key={key} style={{background: "rgba(255,255,255,0.05)", padding: "0.5rem 1rem", borderRadius: "var(--radius-sm)", display: "flex", justifyContent: "space-between"}}>
                         <span style={{textTransform: "capitalize", color: "var(--text-muted)"}}>{key.replace(/([A-Z])/g, ' $1').trim()}</span>
                         <span style={{fontWeight: "bold"}}>{score}/5</span>
                       </div>
                    ))}
                  </div>
                  
                  {feedback.improvementSuggestions && feedback.improvementSuggestions.length > 0 && (
                     <div style={{marginTop: "1rem"}}>
                        <h4 style={{color: "#f59e0b", marginBottom: "0.5rem"}}>How to improve</h4>
                        <ul style={{paddingLeft: "1.5rem", color: "var(--text-muted)"}}>
                          {feedback.improvementSuggestions.map((s,i) => <li key={i}>{s}</li>)}
                        </ul>
                     </div>
                  )}
                  
                  {feedback.expectedVsUserAnalysis && (
                     <div style={{marginTop: "1.5rem", padding: "1.5rem", background: "rgba(255, 255, 255, 0.05)", borderRadius: "var(--radius-sm)"}}>
                        <h4 style={{color: "var(--primary)", marginBottom: "0.5rem"}}>AI Analysis (Expected vs User)</h4>
                        <p style={{color: "var(--text-main)", margin: 0, whiteSpace: "pre-wrap"}}>{feedback.expectedVsUserAnalysis}</p>
                     </div>
                  )}

                  {feedback.modelAnswer && (
                     <div style={{marginTop: "1.5rem", padding: "1.5rem", background: "rgba(16, 185, 129, 0.1)", borderLeft: "4px solid #10b981", borderRadius: "0 var(--radius-sm) var(--radius-sm) 0"}}>
                        <h4 style={{color: "#10b981", marginBottom: "0.5rem"}}>Model Answer Example</h4>
                        <p style={{color: "var(--text-main)", margin: 0, whiteSpace: "pre-wrap"}}>{feedback.modelAnswer}</p>
                     </div>
                  )}
                </div>
              )}
              
              <div style={{display: "flex", gap: "1rem", marginTop: "2rem", flexWrap: "wrap"}}>
                {currentIndex > 0 && (
                  <button onClick={prevQuestion} className="btn btn-secondary">
                    <ArrowLeft size={18} /> Previous
                  </button>
                )}
                
                <button onClick={reattemptQuestion} className="btn btn-secondary">
                  <Edit3 size={18} /> Re-attempt
                </button>
                
                <button onClick={nextQuestion} className="btn btn-primary" style={{marginLeft: "auto"}}>
                  {currentIndex + 1 < questions.length ? "Next Question" : "Finish & See Results"} <ArrowRight size={18} />
                </button>
              </div>
           </div>
        )}
      </div>
    </div>
  );
}
