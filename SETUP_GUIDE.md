# Complete Setup Guide
# Smart Attendance System — Step by Step

---

## STEP 1 — Install Prerequisites

### 1a. Node.js (v18+)
```bash
# Check version
node --version   # should be v18+
npm --version
```
Download from: https://nodejs.org

### 1b. Python (3.9+)
```bash
python3 --version  # should be 3.9+
pip --version
```
Download from: https://python.org

### 1c. MongoDB
**Option A — Local:**
Download from https://www.mongodb.com/try/download/community
Start: `mongod --dbpath /data/db`

**Option B — Cloud (Recommended):**
1. Go to https://cloud.mongodb.com
2. Create free cluster
3. Get connection string: `mongodb+srv://...`

### 1d. Git
```bash
git --version
```

---

## STEP 2 — Clone & Setup Project

```bash
# Clone (or download and extract the project zip)
git clone <your-repo-url>
cd smart-attendance
```

---

## STEP 3 — Setup Backend

```bash
cd backend

# Install dependencies
npm install

# Create environment file
cp .env.example .env
```

Edit `backend/.env`:
```env
PORT=3001
MONGO_URI=mongodb://localhost:27017/smart_attendance
JWT_SECRET=my_super_secret_key_minimum_32_characters
AI_SERVICE_URL=http://localhost:8000
FRONTEND_URL=http://localhost:5173
```

```bash
# Seed the database with demo data
node utils/seeder.js

# Start backend
npm run dev
```

✅ Backend running at http://localhost:3001

---

## STEP 4 — Setup AI Service (Python)

```bash
cd ../ai-service

# Create virtual environment
python3 -m venv venv

# Activate virtual environment
# Mac/Linux:
source venv/bin/activate
# Windows:
venv\Scripts\activate

# Install dependencies (this takes 3-5 minutes)
pip install -r requirements.txt
```

> ⚠️ `face_recognition` requires cmake and dlib. If install fails:
> - Mac: `brew install cmake`
> - Ubuntu: `sudo apt-get install cmake libopenblas-dev liblapack-dev`
> - Windows: Install Visual Studio Build Tools first

```bash
# Create environment file
cp .env.example .env
```

Edit `ai-service/.env`:
```env
ANTHROPIC_API_KEY=sk-ant-your-key-here
FACE_RECOGNITION_THRESHOLD=0.6
```

Get Anthropic API key from: https://console.anthropic.com

```bash
# Start AI service
uvicorn main:app --reload --port 8000
```

✅ AI Service running at http://localhost:8000
✅ API docs at http://localhost:8000/docs

---

## STEP 5 — Setup Frontend

```bash
cd ../frontend

# Install dependencies
npm install

# Create environment file
cp .env.example .env
```

Edit `frontend/.env`:
```env
VITE_API_URL=http://localhost:3001/api
```

```bash
# Start frontend
npm run dev
```

✅ Frontend running at http://localhost:5173

---

## STEP 6 — Verify Everything Works

Open http://localhost:5173

Login with demo credentials:
- Admin:   `admin@college.edu` / `Admin@123`
- Teacher: `teacher@college.edu` / `Teacher@123`

---

## STEP 7 — Register Students with Face Data

1. Go to **Students** page
2. Click **Add Student** → fill in details
3. Click the 📷 camera icon on a student row
4. Upload 5+ clear face photos
5. Click **Upload & Train**
6. Student shows ✅ Trained status

---

## STEP 8 — Take Attendance

1. Go to **Attendance** page
2. Select a Subject and Class
3. Click **Start Camera**
4. Position the class in view
5. Click **Capture & Recognize**
6. Review results and confirm

---

## STEP 9 — Use AI Assistant

1. Go to **AI Assistant** page
2. Click **Upload PDF / Notes** → upload study material
3. Wait for indexing
4. Type questions in the chat
5. Receive answers based on your notes

---

## Docker Deployment (Production)

```bash
# At project root
cp backend/.env.example backend/.env
cp ai-service/.env.example ai-service/.env
# Edit both .env files with production values

# Build and run all services
docker-compose up --build -d

# Check logs
docker-compose logs -f

# Seed database
docker-compose exec backend node utils/seeder.js
```

✅ App running at http://localhost:80

---

## Troubleshooting

### "Cannot access webcam"
- Allow camera permissions in browser
- Use HTTPS in production (required for webcam)
- Try a different browser (Chrome recommended)

### "face_recognition install fails"
```bash
# Mac
brew install cmake
pip install dlib face-recognition

# Ubuntu
sudo apt-get install -y build-essential cmake libopenblas-dev liblapack-dev
pip install dlib face-recognition

# Windows — install Visual Studio Build Tools from:
# https://visualstudio.microsoft.com/visual-cpp-build-tools/
```

### "AI service unavailable"
- Ensure Python AI service is running on port 8000
- Check ANTHROPIC_API_KEY is set correctly
- The app still works without AI service (manual attendance only)

### "MongoDB connection failed"
- Ensure MongoDB is running: `mongod`
- Or use MongoDB Atlas free tier

### Low face recognition accuracy
- Increase training photos (aim for 10+)
- Use well-lit, clear photos
- Lower threshold: `FACE_RECOGNITION_THRESHOLD=0.5`
- Use CNN model: `FACE_DETECTION_MODEL=cnn` (slower but more accurate)

---

## Project Submission Tips

1. Record a demo video showing all features
2. Include this in your README:
   - System architecture diagram
   - Screenshots of each page
   - Tech stack explanation
   - Future enhancements

3. Key talking points:
   - Face recognition pipeline (detect → encode → compare)
   - RAG pipeline (embed → store → retrieve → generate)
   - JWT authentication
   - Responsive glassmorphism UI
   - Microservice architecture
