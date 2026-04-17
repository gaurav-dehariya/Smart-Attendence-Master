# 🎓 AI-Based Smart Attendance System with Face Recognition & RAG Teaching Assistant

A complete B.Tech project featuring face recognition attendance, student management, analytics dashboard, and an AI-powered RAG teaching assistant.

---

## 📁 Project Structure

```
smart-attendance/
├── frontend/          # React + Vite + Tailwind CSS
├── backend/           # Node.js + Express + MongoDB
├── ai-service/        # Python FastAPI + Face Recognition + RAG
└── README.md
```

---

## 🚀 Quick Start

### Prerequisites
- Node.js v18+
- Python 3.9+
- MongoDB (local or Atlas)
- Git

### 1. Clone & Setup

```bash
git clone <your-repo>
cd smart-attendance
```

### 2. Setup Backend (Node.js)

```bash
cd backend
npm install
cp .env.example .env
# Edit .env with your values
npm run dev
```

### 3. Setup Frontend (React)

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

### 4. Setup AI Service (Python FastAPI)

```bash
cd ai-service
python -m venv venv
source venv/bin/activate      # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
uvicorn main:app --reload --port 8000
```

---

## 🌐 Access Points

| Service    | URL                    |
|------------|------------------------|
| Frontend   | http://localhost:5173  |
| Backend    | http://localhost:3001  |
| AI Service | http://localhost:8000  |
| API Docs   | http://localhost:8000/docs |

---

## 👥 Demo Credentials

| Role    | Email               | Password   |
|---------|---------------------|------------|
| Admin   | admin@college.edu   | Admin@123  |
| Teacher | teacher@college.edu | Teacher@123|

---

## 🐳 Docker Deployment

```bash
docker-compose up --build
```

---

## 📊 Features

- ✅ Face Recognition Attendance (multi-face detection)
- ✅ Student Registration with photo upload
- ✅ Real-time webcam capture
- ✅ Daily/Subject-wise attendance dashboard
- ✅ CSV export
- ✅ RAG Teaching Assistant (upload PDFs & ask questions)
- ✅ JWT Authentication
- ✅ Dark mode UI with Glassmorphism
- ✅ Responsive design
