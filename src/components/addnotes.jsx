import LoadingState from './LoadingState'
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { createNote, validateNote } from "../api";
import { normalizeNoteFile, readNoteFile } from "./noteFileText";
import "./AddNotesCss.css";

function AddNotes({ onClose, onAdd }) {
  const fileRef = useRef(null);
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [content, setContent] = useState("");
  const [tags, setTags] = useState("");
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [validation, setValidation] = useState(null);

  // close with the Esc key
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handleSubmit = async () => {
    if (!title.trim() || !subject || !description.trim()) {
      setError("Please enter a title, description, and subject.");
      return;
    }

    setError("");
    setLoading(true);
    try {
      if (!validation) {
        const extractedContent = content.trim() || await readNoteFile(file);
        const result = await validateNote({ title: title.trim(), description: description.trim(), content: extractedContent });
        setValidation({ ...result, content: extractedContent });
        return;
      }
      const note = await createNote({
        title: title.trim(),
        subject,
        description: description.trim(),
        content: validation.content,
        tags: tags.split(/[\s,#]+/).filter(Boolean),
        file,
      });
      onAdd(note);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return createPortal(
    <div className="an-overlay" onClick={onClose}>
      <div className="an-panel" onClick={(e) => e.stopPropagation()}>

        <div className="an-header">
          <div>
            <h2>Add Note</h2>
            <p>Share your notes with other students</p>
          </div>
          <button className="an-close" onClick={onClose} aria-label="Close">✕</button>
        </div>

        <div className="an-body">
          <div className="an-group">
            <label>Note Title</label>
            <input
              type="text"
              placeholder="Enter note title..."
              value={title}
              disabled={loading}
              onChange={(e) => { setTitle(e.target.value); setValidation(null); }}
            />
          </div>

          <div className="an-group">
            <label>Subject</label>
            <select value={subject} onChange={(e) => setSubject(e.target.value)}>
              <option value="">Select subject</option>
              <option>Computer Science</option>
              <option>MCA</option>
              <option>BCA</option>
              <option>Cloud Computing</option>
              <option>DevOps / Linux</option>
              <option>Projects</option>
              <option>Study Material</option>
              <option>Other</option>
            </select>
          </div>

          <div className="an-group">
            <label>Description</label>
            <textarea
              placeholder="Tell students about your notes..."
              value={description}
              disabled={loading}
              onChange={(e) => { setDescription(e.target.value); setValidation(null); }}
            ></textarea>
          </div>

          <div className="an-group">
            <label>Note Content</label>
            <textarea
              className="an-content"
              placeholder="Optional when uploading a file. Paste text here to use it for validation."
              value={content}
              disabled={loading}
              onChange={(e) => { setContent(e.target.value); setValidation(null); }}
            ></textarea>
          </div>

          <div className="an-group">
            <label>Upload Note</label>
            <div className="an-upload">
              <div className="an-upload-icon">📄</div>
              <p>{file ? file.name : "Upload your notes"}</p>
              <span>PDF, DOCX, PPTX or an image</span>
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,.docx,.pptx,image/*"
                hidden
                disabled={loading}
                onChange={(e) => { setFile(normalizeNoteFile(e.target.files[0] || null)); setValidation(null); }}
              />
              <button
                type="button"
                className="an-browse"
                disabled={loading}
                onClick={() => fileRef.current.click()}
              >
                {file ? "Change File" : "Browse File"}
              </button>
            </div>
          </div>

          <div className="an-group">
            <label>Tags</label>
            <input
              type="text"
              placeholder="#AWS  #Cloud  #DevOps"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
            />
          </div>

          {error && <p className="an-error">{error}</p>}

          {validation && (
            <div className={`an-validation an-validation-${validation.isMatch ? "strong" : validation.score >= 60 ? "partial" : "poor"}`}>
              <strong>
                {validation.isMatch ? "✅ Strong match" : validation.score >= 60 ? "⚠️ Partial match" : "❌ Poor match"}
              </strong>
              <span>Content Match: {validation.score}%</span>
              <p>{validation.reason}</p>
              {validation.matchedTopics.length > 0 && <p><b>Matched:</b> {validation.matchedTopics.join(", ")}</p>}
              {validation.missingTopics.length > 0 && <p><b>Missing:</b> {validation.missingTopics.join(", ")}</p>}
              {validation.extraTopics.length > 0 && <p><b>Extra:</b> {validation.extraTopics.join(", ")}</p>}
            </div>
          )}

          <div className="an-actions">
            <button type="button" className="an-cancel" onClick={onClose}>Cancel</button>
            <button type="button" className="an-add" onClick={handleSubmit} disabled={loading}>
              {loading ? <LoadingState compact label={validation ? "Publishing note" : "Checking content"} /> : validation ? "Publish Note" : "Validate Content"}
            </button>
          </div>
        </div>

      </div>
    </div>,
    document.body
  );
}

export default AddNotes;
