# AI Resume Screening System

A full-stack resume screening and candidate ranking platform built with **FastAPI**, **SQLAlchemy**, **PostgreSQL**, and **React (Vite + TypeScript)**. It automates PDF/DOCX resume ingestion, rule-based skill/education/experience extraction, job requirement parsing, and transparent candidate-to-job scoring and ranking.

---

## Project Overview

Recruiting teams often spend significant time manually reading resumes to verify skills, education, and work experience against job requirements. This application streamlines the workflow by providing:

- **User Authentication:** JWT-based registration, login, and session verification with Argon2 password hashing.
- **Candidate & Resume Ingestion:** Candidate profile management plus `.pdf` and `.docx` resume uploads (up to 5 MB), text extraction (selectable PDF, Tesseract OCR fallback, and DOCX paragraphs/tables), canonical technical skill matching, education extraction, and non-overlapping employment duration estimation.
- **Job Description Parsing:** Job posting creation with automatic keyword-based required skill extraction.
- **Explainable Matching & Ranking Engine:** Deterministic scoring comparing candidate skills and experience against job requirements using a transparent default formula (**70% skills + 30% experience**), safe handling of empty skills or missing experience criteria, matched/missing skill breakdowns, and sorted candidate rankings.
- **Recruiter Dashboard (React):** Interactive UI for login/registration, dashboard analytics, candidate management, drag-and-drop resume upload, job management, and visual score/skill gap inspection.

---

## Features

### Backend (`app/`)
- **Authentication (`app/api/auth.py`, `app/core/security.py`)**
  - User registration (`POST /auth/register`) with email normalization and Argon2 hashing (`pwdlib[argon2]`).
  - Login (`POST /auth/login`) returning signed `HS256` JWT bearer tokens (`PyJWT`).
  - Session verification (`GET /auth/me`) protected by `get_current_user`.
- **Candidate Management (`app/main.py`)**
  - Create candidates (`POST /candidates`), list candidates (`GET /candidates`), and inspect a candidate (`GET /candidates/{candidate_id}`).
- **Resume Upload & Extraction (`app/api/resumes.py`, `app/services/`)**
  - Upload `.pdf` and `.docx` resumes (`POST /resumes/upload?candidate_id=...`) with file extension, non-empty, and 5 MB size validation.
  - Extract text using **PyMuPDF** (`pymupdf`) with Tesseract OCR fallback and **python-docx** (paragraphs and tables).
  - Match 41 canonical skills via regex alias patterns (`app/services/skill_extractor.py`) and deduplicate onto `candidate.skills`.
  - Extract structured education (`degree`, `college`, `graduation_year`, `cgpa`) and non-overlapping employment dates / `experience_years` (`app/services/resume_analyzer.py`).
  - List all resumes (`GET /resumes/`), candidate resumes (`GET /resumes/candidate/{candidate_id}`), and resume details (`GET /resumes/{resume_id}`).
- **Job Description Management (`app/api/job_descriptions.py`)**
  - Create job descriptions (`POST /job-descriptions/`) with automatic canonical skill extraction from the description text.
  - List job descriptions (`GET /job-descriptions/`) and retrieve individual jobs (`GET /job-descriptions/{job_id}`).
- **Deterministic Matching & Candidate Ranking (`app/services/matcher.py`, `app/api/matching.py`)**
  - Evaluates candidate skills (with canonical alias normalization) against job-required skills to identify `matched_skills`, `missing_skills`, and `extra_skills`.
  - Resolves candidate experience from both profile `experience_years` and parsed resume `experience` records, comparing against `min_experience_years`.
  - Calculates an explainable overall match percentage (`0.70 * skill_score + 0.30 * experience_score` by default; customizable weights supported).
  - Handles missing experience requirements (`min_experience_years = None` shifts to 100% skill evaluation) and empty skill lists safely without division errors.
  - Ranks candidates deterministically highest match score first (`POST /matching/jobs/{job_id}`, `GET /matching/jobs/{job_id}/ranked`) and evaluates an individual candidate across all jobs (`GET /matching/candidates/{candidate_id}`) or a specific job (`GET /matching/jobs/{job_id}/candidates/{candidate_id}`).

### Frontend (`frontend/`)
- **Login & Registration:** JWT-authenticated portal integrated with `/auth/login`, `/auth/register`, and `/auth/me`.
- **Recruiting Dashboard:** Live candidate, job, resume, and skill demand statistics with quick screening actions.
- **Candidate Management:** Searchable directory, candidate creation form, parsed resume viewer, and per-candidate job match inspector.
- **Resume Upload:** Drag-and-drop PDF/DOCX uploader with client-side validation and instant display of extracted skills, education, experience, and raw text.
- **Job Descriptions:** Create job postings, inspect auto-extracted required skills, and launch candidate screening directly.
- **Screening & Ranking:** Visual SVG match gauges, skill/experience breakdown bars, interactive weight sliders, minimum score filter, green/red matched and missing skill badges, and plain-English formula explanations.

---

## Technology Stack

### Backend
- **Language:** Python 3.13+
- **Web Framework:** FastAPI (`fastapi[standard]`)
- **Database & ORM:** PostgreSQL, SQLAlchemy 2.x, Alembic, `psycopg[binary]`
- **Validation & Config:** Pydantic v2, `pydantic-settings`, `python-dotenv`
- **Security:** `PyJWT`, `pwdlib[argon2]`
- **Document Parsing:** `pymupdf` (PDF + Tesseract OCR), `python-docx` (DOCX), `python-multipart`
- **Package Manager:** `uv`

### Frontend
- **Framework:** React 19 + TypeScript + Vite
- **Icons:** `lucide-react`
- **Styling:** Custom CSS design system (`frontend/src/styles/global.css`)

---

## Project Architecture

```text
ai-resume-screening-system/
├── alembic/
│   ├── versions/                  # Database migration scripts
│   ├── env.py                     # Alembic environment wired to Base & engine
│   └── script.py.mako             # Migration template
├── app/
│   ├── api/
│   │   ├── auth.py                # /auth/register, /auth/login, /auth/me
│   │   ├── deps.py                # JWT Bearer auth dependency
│   │   ├── job_descriptions.py    # /job-descriptions endpoints
│   │   ├── matching.py            # /matching endpoints (job ranking & candidate matches)
│   │   └── resumes.py             # /resumes endpoints (upload & retrieval)
│   ├── core/
│   │   ├── config.py              # Settings loaded from .env
│   │   └── security.py            # Argon2 password hashing & JWT utilities
│   ├── database/
│   │   └── session.py             # SQLAlchemy engine, SessionLocal, Base, get_db
│   ├── models/
│   │   ├── candidate.py           # Candidate ORM model
│   │   ├── job_description.py     # JobDescription ORM model
│   │   ├── resume.py              # Resume ORM model
│   │   └── user.py                # User ORM model
│   ├── schemas/
│   │   ├── candidate.py           # Candidate request/response schemas
│   │   ├── job_description.py     # JobDescription schemas
│   │   ├── matching.py            # Matching & ranking schemas
│   │   ├── resume.py              # Resume response schema
│   │   └── user.py                # User & token schemas
│   ├── services/
│   │   ├── matcher.py             # Deterministic matching & ranking engine
│   │   ├── resume_analyzer.py     # Education & non-overlapping experience extractors
│   │   ├── resume_parser.py       # PDF (PyMuPDF/OCR) & DOCX text extractor
│   │   └── skill_extractor.py     # Canonical keyword/alias skill extractor
│   └── main.py                    # FastAPI app, CORS, lifespan, candidate routes
├── frontend/
│   ├── src/
│   │   ├── api/client.ts          # Typed API client with JWT injection
│   │   ├── components/            # Layout, ScoreGauge, MatchCard
│   │   ├── pages/                 # Auth, Dashboard, Candidates, Resumes, Jobs, Screening
│   │   ├── styles/global.css      # Application styles
│   │   ├── types/api.ts           # TypeScript interfaces
│   │   ├── App.tsx                # Root authenticated application router
│   │   └── main.tsx               # React entry point
│   ├── .env.example               # Frontend API URL template
│   ├── package.json
│   └── vite.config.ts
├── tests/
│   ├── test_services.py           # Unit tests for extractors, parser, and matcher
│   └── test_api.py                # FastAPI + PostgreSQL integration tests
├── alembic.ini
├── pyproject.toml
├── test_db_connection.py
└── .env.example
```

---

## Local Setup & Running

### 1. Clone the Repository
```bash
git clone https://github.com/rakeshmeesala95536-svg/ai-resume-screening-system.git
cd ai-resume-screening-system
```

### 2. Backend Setup
1. Install Python dependencies (and ensure `pymupdf` and `python-docx` are available in the virtual environment):
   ```bash
   uv sync
   ```
2. Configure environment variables:
   ```bash
   cp .env.example .env
   ```
   Update `.env` with your PostgreSQL connection string and JWT secret:
   ```env
   DATABASE_URL=postgresql+psycopg://<username>:<password>@localhost:5432/resume_screening_db
   SECRET_KEY=<your-long-random-secret-key>
   ALGORITHM=HS256
   ACCESS_TOKEN_EXPIRE_MINUTES=30
   ```
3. Ensure PostgreSQL is running locally on port `5432` with the `resume_screening_db` database created, then verify connectivity and apply migrations:
   ```bash
   uv run python test_db_connection.py
   uv run alembic upgrade head
   ```
4. Start the FastAPI server:
   ```bash
   uv run uvicorn app.main:app --reload
   ```
   - Swagger UI: `http://127.0.0.1:8000/docs`
   - ReDoc: `http://127.0.0.1:8000/redoc`

### 3. Frontend Setup
1. Install frontend dependencies:
   ```bash
   cd frontend
   npm install
   ```
2. (Optional) Copy `.env.example` to `.env` if your backend runs on a non-default URL (`http://127.0.0.1:8000` is the default):
   ```bash
   cp .env.example .env
   ```
3. Start the React development server:
   ```bash
   npm run dev
   ```
   Open `http://127.0.0.1:5173` in your browser.

---

## Running Tests

### Backend Unit & Integration Tests
The test suite runs against PostgreSQL using rolled-back transactions and temporary upload directories so existing database records are preserved:
```bash
python -m unittest discover -s tests -v
```
*(Or via the project virtual environment: `.venv\Scripts\python.exe -m unittest discover -s tests -v` on Windows.)*

### Frontend Type-Check & Production Build
```bash
cd frontend
npm run build
```

---

## API Documentation

### General
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/` | Health/welcome message |

### Authentication (`/auth`)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/auth/register` | Register a new user account |
| `POST` | `/auth/login` | Authenticate user and return a JWT bearer token |
| `GET` | `/auth/me` | Return the authenticated user (Bearer token required) |

### Candidates
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/candidates` | Create a new candidate profile |
| `GET` | `/candidates` | List all candidate profiles |
| `GET` | `/candidates/{candidate_id}` | Retrieve a single candidate profile |

### Resumes (`/resumes`)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/resumes/upload?candidate_id={uuid}` | Upload a `.pdf` or `.docx` resume, extract text/skills/education/experience, and persist to PostgreSQL |
| `GET` | `/resumes/` | List all uploaded resumes |
| `GET` | `/resumes/candidate/{candidate_id}` | List resumes belonging to a candidate |
| `GET` | `/resumes/{resume_id}` | Retrieve a single resume record |

### Job Descriptions (`/job-descriptions`)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/job-descriptions/` | Create a job description and extract required technical skills |
| `GET` | `/job-descriptions/` | List all job descriptions (newest first) |
| `GET` | `/job-descriptions/{job_id}` | Retrieve a single job description |

### Matching & Ranking (`/matching`)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/matching/jobs/{job_id}` | Match all or selected candidates against a job description (supports custom `skill_weight`, `experience_weight`, `min_score`, `limit`) |
| `GET` | `/matching/jobs/{job_id}/ranked` | Retrieve ranked candidates for a job description ordered highest match score first |
| `GET` | `/matching/candidates/{candidate_id}` | Retrieve an individual candidate's matching results across all job descriptions |
| `GET` | `/matching/jobs/{job_id}/candidates/{candidate_id}` | Retrieve an individual candidate's detailed match score and skill/experience breakdown for a specific job |

---

## Screenshots

> Add screenshots of the running application before publishing:

- **Login & Registration:** `![Login Page](docs/screenshots/login.png)` *(placeholder)*
- **Recruiting Dashboard:** `![Dashboard](docs/screenshots/dashboard.png)` *(placeholder)*
- **Candidate Screening & Ranking:** `![Screening & Ranking](docs/screenshots/screening-ranking.png)` *(placeholder)*
- **Resume Upload & Extraction:** `![Resume Upload](docs/screenshots/resume-upload.png)` *(placeholder)*

---

## Author

**Rakesh Meesala**
- GitHub: [rakeshmeesala95536-svg/ai-resume-screening-system](https://github.com/rakeshmeesala95536-svg/ai-resume-screening-system)
