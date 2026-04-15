import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UploadCloud, FileText, Sparkles } from 'lucide-react';

export default function UploadNotes({ user }) {
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [rawText, setRawText] = useState('');
  const [file, setFile] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!rawText && !file) return alert('Please provide some text or a document.');
    
    setIsProcessing(true);
    const formData = new FormData();
    formData.append('userId', user.id);
    formData.append('title', title || 'Untitled Note');
    if (rawText) formData.append('rawText', rawText);
    if (file) formData.append('document', file);

    try {
      const res = await fetch('http://localhost:3001/api/notes', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (data.note) {
        navigate(`/practice/${data.note.id}`);
      } else {
        alert(data.error || 'Failed to upload');
        setIsProcessing(false);
      }
    } catch (e) {
      console.error(e);
      alert('Error uploading document');
      setIsProcessing(false);
    }
  };

  return (
    <div className="animate-fade-in" style={{maxWidth: "700px", margin: "0 auto"}}>
      <div style={{textAlign: "center", marginBottom: "2.5rem"}}>
        <h1 style={{fontSize: "2.5rem", marginBottom: "1rem"}}>Upload Your Notes</h1>
        <p style={{color: "var(--text-muted)", fontSize: "1.1rem"}}>
          Paste your study materials or upload a document. Our AI will automatically extract key concepts and prep them for practice.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="glass-panel" style={{padding: "2.5rem"}}>
        <div className="input-group">
          <label className="input-label">Note Title</label>
          <input 
            type="text" 
            className="input-field" 
            value={title} 
            onChange={e => setTitle(e.target.value)} 
            placeholder="e.g., Photosynthesis Chapter 5"
            required
          />
        </div>

        <div className="input-group" style={{marginTop: "1.5rem"}}>
          <label className="input-label">Upload Document (Text/Image/PDF for OCR)</label>
          <div style={{
            border: "2px dashed var(--border)", 
            padding: "2rem", 
            borderRadius: "var(--radius-md)",
            textAlign: "center",
            background: "rgba(15, 23, 42, 0.4)",
            transition: "all 0.2s"
          }}>
            <UploadCloud size={48} color="var(--text-muted)" style={{marginBottom: "1rem"}}/>
            <div>
              <input 
                type="file" 
                id="file-upload" 
                onChange={e => setFile(e.target.files[0])} 
                style={{display: "none"}}
              />
              <label htmlFor="file-upload" className="btn btn-secondary">
                {file ? file.name : "Choose File"}
              </label>
            </div>
          </div>
        </div>

        <div style={{textAlign: "center", margin: "1.5rem 0", color: "var(--text-muted)"}}>
          — OR —
        </div>

        <div className="input-group">
          <label className="input-label">Paste Text Content</label>
          <textarea 
            className="input-field" 
            value={rawText} 
            onChange={e => setRawText(e.target.value)} 
            placeholder="Paste your notes here..."
            style={{minHeight: "150px"}}
          />
        </div>

        <div style={{marginTop: "2.5rem"}}>
          <button type="submit" className="btn btn-primary" style={{width: "100%", padding: "1rem", fontSize: "1.1rem"}} disabled={isProcessing}>
            {isProcessing ? (
              <><div className="spinner" style={{width: "20px", height: "20px"}}></div> Analyzing Notes...</>
            ) : (
              <><Sparkles size={20} /> Process & Generate Practice</>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
