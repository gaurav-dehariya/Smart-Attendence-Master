import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  MessageSquare, Send, Upload, Trash2, FileText,
  Bot, User, Loader2, BookOpen, ChevronDown, X, AlertTriangle
} from 'lucide-react'
import api from '../utils/api'
import { format } from 'date-fns'

const SUGGESTED = [
  'What are the main topics covered in the uploaded notes?',
  'Explain the most important concept from the study material.',
  'Summarize the key points from the documents.',
  'What should I focus on for the exam?',
]

export default function AssistantPage() {
  const [messages,   setMessages]   = useState([])
  const [input,      setInput]      = useState('')
  const [loading,    setLoading]    = useState(false)
  const [documents,  setDocuments]  = useState([])
  const [uploading,  setUploading]  = useState(false)
  const [subject,    setSubject]    = useState('All')
  const [sessionId,  setSessionId]  = useState(null)
  const [error,      setError]      = useState('')
  const bottomRef  = useRef(null)
  const fileRef    = useRef(null)

  useEffect(() => { fetchDocuments() }, [])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const fetchDocuments = async () => {
    try {
      const { data } = await api.get('/assistant/documents')
      setDocuments(data.documents || [])
    } catch { /* AI service may be offline */ }
  }

  const sendMessage = async (text = input.trim()) => {
    if (!text || loading) return
    setInput('')
    setError('')

    const userMsg = { role: 'user', content: text, id: Date.now() }
    setMessages(m => [...m, userMsg])
    setLoading(true)

    try {
      const { data } = await api.post('/assistant/chat', {
        question: text,
        subject: subject !== 'All' ? subject : undefined,
        sessionId,
      })

      setSessionId(data.sessionId)
      setMessages(m => [...m, {
        role:    'assistant',
        content: data.answer,
        sources: data.sources || [],
        id:      Date.now() + 1,
      }])
    } catch (err) {
      const msg = err.response?.data?.fallback || err.response?.data?.error || 'Something went wrong.'
      setError(msg)
      setMessages(m => [...m, {
        role:    'assistant',
        content: msg,
        isError: true,
        id:      Date.now() + 1,
      }])
    } finally {
      setLoading(false)
    }
  }

  const handleUpload = async e => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    const fd = new FormData()
    fd.append('document', file)
    fd.append('subject', subject !== 'All' ? subject : 'General')
    fd.append('title', file.name.replace(/\.[^.]+$/, '').replace(/_/g, ' '))
    try {
      await api.post('/assistant/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
      fetchDocuments()
      setMessages(m => [...m, {
        role:    'assistant',
        content: `📄 Document **"${file.name}"** uploaded and indexed successfully! You can now ask questions about its content.`,
        id:      Date.now(),
      }])
    } catch (err) {
      setError('Upload failed: ' + (err.response?.data?.error || err.message))
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

  const handleDelete = async docId => {
    try {
      await api.delete(`/assistant/documents/${docId}`)
      fetchDocuments()
    } catch { /* ignore */ }
  }

  const clearChat = () => { setMessages([]); setSessionId(null) }

  // Subject list from docs
  const subjects = ['All', ...new Set(documents.map(d => d.subject).filter(Boolean))]

  return (
    <div className="flex gap-6 h-[calc(100vh-5rem)]">
      {/* ── Left: Chat ── */}
      <div className="flex-1 flex flex-col glass-card overflow-hidden">
        {/* Chat header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.07]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary-500 to-purple-600 flex items-center justify-center">
              <Bot size={16} className="text-white" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">AI Teaching Assistant</h3>
              <p className="text-[11px] text-slate-500">RAG-powered · answers from your notes</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {/* Subject filter */}
            <div className="relative">
              <select
                className="input-dark text-xs py-1.5 pr-7 pl-3 appearance-none"
                value={subject}
                onChange={e => setSubject(e.target.value)}
              >
                {subjects.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
              <ChevronDown size={11} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
            </div>
            {messages.length > 0 && (
              <button onClick={clearChat} className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 transition-colors" title="Clear chat">
                <Trash2 size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {messages.length === 0 ? (
            <WelcomeScreen onSuggest={sendMessage} hasDocs={documents.length > 0} />
          ) : (
            messages.map(msg => <ChatMessage key={msg.id} msg={msg} />)
          )}
          {loading && <TypingIndicator />}
          <div ref={bottomRef} />
        </div>

        {/* Error banner */}
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className="mx-4 mb-2 flex items-start gap-2 px-3 py-2 rounded-lg text-xs text-amber-400 border border-amber-500/30"
              style={{ background: 'rgba(245,158,11,0.1)' }}
            >
              <AlertTriangle size={13} className="mt-0.5 shrink-0" />
              <span>{error}</span>
              <button onClick={() => setError('')} className="ml-auto shrink-0"><X size={12} /></button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Input */}
        <div className="px-4 py-4 border-t border-white/[0.07]">
          <div className="flex gap-2">
            <input
              className="input-dark flex-1"
              placeholder="Ask a question about your study material…"
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage()}
              disabled={loading}
            />
            <button
              onClick={() => sendMessage()}
              disabled={!input.trim() || loading}
              className="btn-primary px-3.5 disabled:opacity-40"
            >
              {loading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            </button>
          </div>
          <p className="text-[10px] text-slate-600 mt-1.5 px-1">
            Answers are based only on uploaded study materials. Press Enter to send.
          </p>
        </div>
      </div>

      {/* ── Right: Documents ── */}
      <div className="w-72 flex flex-col glass-card overflow-hidden">
        <div className="px-4 py-4 border-b border-white/[0.07]">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <BookOpen size={15} className="text-primary-400" />
            Knowledge Base
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5">{documents.length} document(s) indexed</p>
        </div>

        {/* Upload */}
        <div className="px-4 py-3 border-b border-white/[0.07]">
          <input ref={fileRef} type="file" accept=".pdf,.txt,.md,.docx" className="hidden" onChange={handleUpload} />
          <button
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-sm border border-dashed border-primary-500/40 text-primary-400 hover:bg-primary-500/10 transition-colors disabled:opacity-50"
          >
            {uploading
              ? <><Loader2 size={14} className="animate-spin" /> Uploading…</>
              : <><Upload size={14} /> Upload PDF / Notes</>
            }
          </button>
          <p className="text-[10px] text-slate-600 text-center mt-1">PDF, TXT, MD, DOCX supported</p>
        </div>

        {/* Document list */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
          {documents.length === 0 ? (
            <div className="text-center py-8">
              <FileText size={28} className="text-slate-600 mx-auto mb-2" />
              <p className="text-slate-500 text-xs">No documents yet</p>
              <p className="text-slate-600 text-xs mt-1">Upload notes to ask questions</p>
            </div>
          ) : (
            documents.map(doc => (
              <div
                key={doc.doc_id || doc.filename}
                className="flex items-start gap-2 p-2.5 rounded-xl hover:bg-white/[0.04] group transition-colors"
              >
                <FileText size={14} className="text-primary-400 mt-0.5 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-slate-300 truncate font-medium">{doc.title || doc.filename}</p>
                  <p className="text-[10px] text-slate-500">
                    {doc.subject || 'General'}
                    {doc.chunks_stored ? ` · ${doc.chunks_stored} chunks` : ''}
                  </p>
                </div>
                {doc.doc_id && (
                  <button
                    onClick={() => handleDelete(doc.doc_id)}
                    className="opacity-0 group-hover:opacity-100 p-1 text-slate-600 hover:text-red-400 transition-all"
                  >
                    <Trash2 size={12} />
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}

// ── Sub-components ───────────────────────────────────────────────────────────

function WelcomeScreen({ onSuggest, hasDocs }) {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center px-4 py-8">
      <motion.div
        animate={{ y: [0, -8, 0] }}
        transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
        className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary-500 to-purple-600 flex items-center justify-center mb-4 shadow-lg shadow-primary-500/30"
      >
        <Bot size={30} className="text-white" />
      </motion.div>
      <h3 className="text-lg font-semibold text-white mb-2">AI Teaching Assistant</h3>
      <p className="text-slate-400 text-sm max-w-xs mb-6">
        {hasDocs
          ? 'Ask anything about your uploaded study material. I\'ll answer based on your notes.'
          : 'Upload your PDFs and notes first, then ask me anything about them!'}
      </p>
      {hasDocs && (
        <div className="w-full max-w-sm space-y-2">
          <p className="text-xs text-slate-500 mb-2">Try asking:</p>
          {SUGGESTED.map(s => (
            <button
              key={s}
              onClick={() => onSuggest(s)}
              className="w-full text-left text-xs px-3 py-2.5 rounded-xl text-slate-300 hover:text-white border border-white/[0.07] hover:border-primary-500/40 hover:bg-primary-500/05 transition-all"
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function ChatMessage({ msg }) {
  const isUser = msg.role === 'user'

  // Simple markdown-like rendering for bold text
  const renderContent = text => {
    const parts = text.split(/(\*\*[^*]+\*\*)/)
    return parts.map((p, i) =>
      p.startsWith('**') && p.endsWith('**')
        ? <strong key={i} className="text-white font-semibold">{p.slice(2, -2)}</strong>
        : <span key={i}>{p}</span>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`flex gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
    >
      {/* Avatar */}
      <div className={`w-7 h-7 rounded-lg shrink-0 flex items-center justify-center ${
        isUser
          ? 'bg-primary-600'
          : msg.isError ? 'bg-red-500/20 border border-red-500/30' : 'bg-gradient-to-br from-primary-500 to-purple-600'
      }`}>
        {isUser ? <User size={14} className="text-white" /> : <Bot size={14} className="text-white" />}
      </div>

      {/* Bubble */}
      <div className={`max-w-[80%] space-y-2 ${isUser ? 'items-end' : 'items-start'} flex flex-col`}>
        <div className={`px-4 py-3 rounded-2xl text-sm leading-relaxed ${
          isUser
            ? 'bg-primary-600 text-white rounded-tr-sm'
            : msg.isError
              ? 'text-red-300 border border-red-500/20 rounded-tl-sm'
              : 'text-slate-200 rounded-tl-sm'
        }`} style={!isUser && !msg.isError ? { background: 'rgba(255,255,255,0.06)' } : {}}>
          {renderContent(msg.content)}
        </div>

        {/* Sources */}
        {msg.sources?.length > 0 && (
          <div className="flex flex-wrap gap-1.5 max-w-full">
            {msg.sources.map((src, i) => (
              <span key={i} className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] text-primary-400 border border-primary-500/30" style={{ background: 'rgba(79,110,240,0.08)' }}>
                <FileText size={9} />
                {src.title || src.filename}
                <span className="text-slate-600">·{Math.round(src.score * 100)}%</span>
              </span>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  )
}

function TypingIndicator() {
  return (
    <div className="flex gap-3">
      <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-primary-500 to-purple-600 flex items-center justify-center shrink-0">
        <Bot size={14} className="text-white" />
      </div>
      <div className="px-4 py-3 rounded-2xl rounded-tl-sm" style={{ background: 'rgba(255,255,255,0.06)' }}>
        <div className="flex gap-1 items-center h-4">
          {[0, 1, 2].map(i => (
            <motion.div
              key={i}
              animate={{ y: [0, -4, 0] }}
              transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.15 }}
              className="w-1.5 h-1.5 rounded-full bg-slate-400"
            />
          ))}
        </div>
      </div>
    </div>
  )
}
