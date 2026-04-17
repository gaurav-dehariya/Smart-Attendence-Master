# API Documentation
# Smart Attendance System

Base URL: `http://localhost:3001/api`
Auth: Bearer JWT token in Authorization header

---

## Authentication

### POST /auth/register
Register a new teacher/admin account.

**Body:**
```json
{
  "name": "Dr. Ramesh Kumar",
  "email": "teacher@college.edu",
  "password": "Teacher@123",
  "role": "teacher",           // "teacher" | "admin"
  "department": "CSE"
}
```
**Response:** `{ token, user }`

---

### POST /auth/login
Login and receive JWT token.

**Body:**
```json
{ "email": "teacher@college.edu", "password": "Teacher@123" }
```
**Response:** `{ token, user }`

---

### GET /auth/me  🔒
Get current authenticated user profile.

---

## Students

### GET /students  🔒
List all students. Query params: `search`, `class`, `page`, `limit`

### POST /students  🔒
Register a new student.

**Body:**
```json
{
  "name": "Priya Sharma",
  "rollNumber": "CSEA-001",
  "email": "priya@student.edu",
  "class": "CSE-A",
  "semester": 3,
  "department": "CSE"
}
```

### PUT /students/:id  🔒
Update student details.

### DELETE /students/:id  🔒
Soft-delete a student (sets `isActive: false`).

### POST /students/:id/upload-faces  🔒
Upload face images for recognition.

**Form data:**
- `images` — multiple image files (JPEG/PNG)

**Response:**
```json
{
  "message": "3 image(s) uploaded successfully",
  "imagesCount": 3,
  "embeddingsGenerated": true
}
```

### POST /students/:id/retrain  🔒
Retrigger face embedding generation.

---

## Attendance

### POST /attendance/recognize  🔒
Capture class photo and auto-mark attendance.

**Form data:**
- `classPhoto` — image file
- `subjectId` — MongoDB subject ID
- `class` — class string e.g. "CSE-A"

**Response:**
```json
{
  "message": "Attendance recorded successfully",
  "attendance": {
    "id": "...",
    "subject": "Data Structures",
    "class": "CSE-A",
    "date": "2024-01-15T10:30:00Z",
    "stats": {
      "totalStudents": 30,
      "presentCount": 24,
      "absentCount": 6,
      "attendancePercentage": 80
    },
    "attendanceList": [
      { "rollNumber": "CSEA-001", "studentName": "Priya Sharma", "status": "present", "confidence": 0.92 }
    ]
  }
}
```

### POST /attendance/manual  🔒
Manually record attendance.

### GET /attendance  🔒
List attendance sessions. Query: `subject`, `class`, `date`, `startDate`, `endDate`

### GET /attendance/:id  🔒
Single session with full student list.

### PATCH /attendance/:id/update-student  🔒
Update one student's status in a session.

---

## Subjects

### GET /subjects  🔒
List all subjects. Query: `class`

### POST /subjects  🔒
Create a subject.

### PUT /subjects/:id  🔒 / DELETE /subjects/:id  🔒

---

## Reports

### GET /reports/dashboard  🔒
Dashboard stats + 7-day trend.

### GET /reports/student/:studentId  🔒
Per-student subject-wise breakdown.

### GET /reports/subject/:subjectId  🔒
Session-by-session data for a subject.

### GET /reports/export-csv  🔒
Download attendance as CSV.
Query: `subjectId`, `class`, `startDate`, `endDate`

---

## AI Assistant

### POST /assistant/upload  🔒
Upload a study document (PDF/DOCX/TXT/MD).

**Form data:**
- `document` — file
- `subject` — e.g. "Data Structures"
- `title` — display name

### POST /assistant/chat  🔒
Ask a question to the RAG assistant.

**Body:**
```json
{
  "question": "What is a binary search tree?",
  "subject": "Data Structures",
  "sessionId": null
}
```
**Response:**
```json
{
  "answer": "A binary search tree (BST) is...",
  "sources": [
    { "title": "DSA Notes", "filename": "dsa.pdf", "score": 0.87 }
  ],
  "sessionId": "abc123"
}
```

### GET /assistant/documents  🔒
List all indexed documents.

### DELETE /assistant/documents/:docId  🔒
Remove a document from the knowledge base.

---

## AI Service (Python FastAPI — port 8000)

### POST /face/register
Register student face embeddings.

### POST /face/recognize
Recognize faces in a class photo.

### GET /face/registered
List students with registered embeddings.

### POST /rag/upload
Ingest a document into ChromaDB.

### POST /rag/chat
RAG query (question → retrieve → generate).

### GET /rag/documents
List all indexed documents.

### DELETE /rag/documents/:doc_id
Remove document from vector store.
