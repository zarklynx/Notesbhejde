import { useRef } from 'react'

const contactUrl = 'https://github.com/zarklynx/Notesbhejde/issues/new'
const upcomingSocials = ['Instagram', 'LinkedIn', 'GitHub']

export default function DashboardFooter({ onHome, onMyNotes }) {
  const help = useRef(null)

  return (
    <footer className="footer_section">
      <div className="footer-brand">
        <h2>Notes<span>bhejde</span></h2>
        <p>Learn • Share • Grow</p>
      </div>
      <nav className="footer-links" aria-label="Footer">
        <button type="button" onClick={onHome}>Home</button>
        <button type="button" onClick={onMyNotes}>My Notes</button>
        <span className="footer-upcoming">Study Groups <small>Coming soon</small></span>
        <button type="button" onClick={() => help.current.showModal()}>Help</button>
        <a href={contactUrl} target="_blank" rel="noopener noreferrer">Contact</a>
      </nav>
      <div className="footer-bottom">
        <p>© 2026 NotesBhejde</p>
        <div className="footer-socials">
          {upcomingSocials.map(name => (
            <span className="footer-upcoming" key={name}>{name} <small>Coming soon</small></span>
          ))}
        </div>
      </div>

      <dialog ref={help} className="footer-help" aria-labelledby="footer-help-title">
        <h2 id="footer-help-title">NotesBhejde Help</h2>
        <dl>
          <div>
            <dt>How do I share a note?</dt>
            <dd>Choose Add Notes, fill in the details, and attach a PDF, Word document, PowerPoint, or image. Select Validate Content, then Publish Note.</dd>
          </div>
          <div>
            <dt>How do I use Masterji?</dt>
            <dd>Open a note and use Masterji to ask a question about it, request a summary, or practice a topic.</dd>
          </div>
          <div>
            <dt>Where can I report a problem?</dt>
            <dd><a href={contactUrl} target="_blank" rel="noopener noreferrer">Open a GitHub issue</a> to report a bug or suggest a feature. Issues are public, so leave out private information.</dd>
          </div>
        </dl>
        <form method="dialog"><button type="submit">Close</button></form>
      </dialog>
    </footer>
  )
}
