# AI Resume Screening System

A backend API built with **FastAPI**, **SQLAlchemy**, and **PostgreSQL** for automating resume ingestion, text extraction, structured candidate profiling, and user authentication.

---

## Project Overview

Recruiting teams often spend significant time manually reviewing PDF and DOCX resumes to identify candidate skills, education, and work history. The **AI Resume Screening System** automates the initial stages of resume processing by providing a RESTful API that:

- Manages user registration and JWT-based authentication.
- Creates and retrieves candidate profiles.
- Accepts PDF and DOCX resume uploads (up to 5 MB), extracts raw text, and parses technical skills, education details, and employment duration.
- Persists candidate and resume metadata in PostgreSQL for downstream evaluation and ranking.

---

## Features

### Currently Implemented
- **Authentication & Authorization (`app/api/auth.py`)**
  - User registration with email normalization and Argon2 password hashing (`pwdlib[argon2]`).
  - User login returning signed JWT bearer access tokens (`PyJWT`).
  - Protected `/auth/me` endpoint for retrieving the authenticated user.
- **Candidate Management (`app/main.py`)**
  - Create candidate profiles (`POST /candidates`) and list all candidates (`GET /candidates`).
- **Resume Upload & Validation (`app/api/resumes.py`)**
  - Upload `.pdf` and `.docx` resumes (`POST /resumes/upload`) with file extension, non-empty, and 5 MB size validation.
  - Unique UUID-based file storage under `uploads/resumes/`.
- **Resume Text Extraction (`app/services/resume_parser.py`)**
  - PDF text extraction via **PyMuPDF** (`pymupdf`).
  - DOCX paragraph extraction via **python-docx**.
- **Skill, Education & Experience Extraction**
  - Canonical technical skill matching across 40+ skill aliases (`app/services/skill_extractor.py`) and automatic deduplicated merging into the candidate's `skills` list.
  - Regex-based extraction of education details (`degree`, `college`, `graduation_year`, `cgpa`) and employment date ranges / estimated `experience_years` (`app/services/resume_analyzer.py`).
- **Database & Migrations**
  - SQLAlchemy 2.x ORM models (`Candidate`, `User`, `Resume`) with PostgreSQL (`psycopg`).
  - Alembic configured in `alembic/env.py` with `connect_timeout=5` in `app/database/session.py`.

### Planned / In Progress
- Persisting `education` and `experience` JSON fields via an Alembic migration (`Resume` model already defines both columns; migration pending).
- Full candidate CRUD (update/delete) and resume listing/retrieval endpoints.
- Job description ingestion and parsing.
- AI/LLM-based resume-to-job matching, scoring, and candidate ranking.
- Frontend dashboard and production deployment.

---

## Technology Stack

- **Language:** Python 3.13+
- **Web Framework:** FastAPI (`fastapi[standard]`)
- **Database:** PostgreSQL
- **ORM & Migrations:** SQLAlchemy, Alembic, `psycopg[binary]`
- **Configuration:** `pydantic-settings`, `python-dotenv`
- **Security & Auth:** `PyJWT`, `pwdlib[argon2]`
- **Document Parsing:** `pymupdf` (PDF), `python-docx` (DOCX), `python-multipart` (file uploads)
- **Package Manager:** `uv`

---

## Project Architecture

```text
ai-resume-screening-system/
├── alembic/
│   ├── versions/                  # Database migration scripts
│   ├── env.py                     # Alembic environment wired to Base & engine
│   └── script.py.mako             # Migration file template
├── app/
│   ├── api/
│   │   ├── auth.py                # /auth/register, /auth/login, /auth/me
│   │   ├── deps.py                # FastAPI dependencies (current user auth)
│   │   └── resumes.py             # /resumes/upload endpoint
│   ├── core/
│   │   ├── config.py              # Pydantic Settings loaded from .env
│   │   └── security.py            # Argon2 hashing & JWT token utilities
│   ├── database/
│   │   └── session.py             # SQLAlchemy engine, SessionLocal, Base, get_db
│   ├── models/
│   │   ├── candidate.py           # Candidate ORM model
│   │   ├── resume.py              # Resume ORM model
│   │   └── user.py                # User ORM model
│   ├── schemas/
│   │   ├── candidate.py           # Pydantic schemas for candidates
│   │   └── user.py                # Pydantic schemas for users & tokens
│   ├── services/
│   │   ├── resume_analyzer.py     # Education & experience regex extractors
│   │   ├── resume_parser.py       # PDF (PyMuPDF) & DOCX text extraction
│   │   └── skill_extractor.py     # Canonical skill alias matching
│   └── main.py                    # FastAPI app, lifespan, home & candidate routes
├── tests/                         # Test suite directory
├── uploads/                       # Uploaded resume files (created at runtime)
├── alembic.ini                    # Alembic configuration
├── create_tables.py               # Standalone table creation helper
├── pyproject.toml                 # Project metadata and dependencies
├── test_db_connection.py          # PostgreSQL connectivity check (SELECT 1)
└── .env.example                   # Environment variable template
```

---

## Installation and Setup

### 1. Clone the Repository
```bash
git clone https://github.com/rakeshmeesala95536-svg/ai-resume-screening-system.git
cd ai-resume-screening-system
```

### 2. Install Dependencies with `uv`
```bash
uv sync
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your local values:
```bash
cp .env.example .env
```

`.env.example` variables:
```env
DATABASE_URL=postgresql+psycopg://<username>:<password>@localhost:5432/resume_screening_db
SECRET_KEY=<your-long-random-secret-key>
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30
```

> **Note:** Never commit `.env` or expose real database credentials, passwords, or secret keys.

---

## Database Setup

1. Ensure PostgreSQL is running locally on port `5432` and create the `resume_screening_db` database.
2. Verify database connectivity:
   ```bash
   uv run python test_db_connection.py
   ```
3. Check the current Alembic migration state:
   ```bash
   uv run alembic current
   ```
4. Generate a new migration after model changes and apply migrations:
   ```bash
   uv run alembic revision --autogenerate -m "describe your change"
   uv run alembic upgrade head
   ```

*(Note: `app/main.py` also calls `Base.metadata.create_all(bind=engine)` during application startup lifespan.)*

---

## Running the Application

Start the FastAPI development server:
```bash
uv run fastapi dev app/main.py
```

Or run with Uvicorn directly:
```bash
uv run uvicorn app.main:app --reload
```

Once running, access the interactive API documentation:
- **Swagger UI:** `http://127.0.0.1:8000/docs`
- **ReDoc:** `http://127.0.0.1:8000/redoc`

---

## API Endpoints

### General
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/` | Health/welcome message |

### Authentication (`/auth`)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/auth/register` | Register a new user account |
| `POST` | `/auth/login` | Authenticate user and return a JWT access token |
| `GET` | `/auth/me` | Get the currently authenticated user (Bearer token required) |

### Candidates
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/candidates` | Create a new candidate profile |
| `GET` | `/candidates` | Retrieve all candidate profiles |

### Resumes (`/resumes`)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/resumes/upload` | Upload a PDF/DOCX resume for a `candidate_id`, extract text, skills, education, and experience, and save the resume record |

---

## Future Enhancements

- **Job Description Processing:** Create job posting models and extract required skills and experience criteria from job descriptions.
- **AI-Based Resume–Job Matching:** Use NLP/LLM embeddings and semantic similarity to match candidate profiles against job requirements.
- **Candidate Scoring & Ranking:** Compute weighted match scores and expose ranked candidate endpoints per job.
- **Frontend Dashboard:** Build a web UI for recruiters to upload resumes, manage candidates, and review rankings.
- **Testing & Deployment:** Expand automated unit/integration tests in `tests/`, containerize with Docker, and add CI/CD deployment workflows.

---

## Author

**Rakesh Meesala**
- GitHub: [rakeshmeesala95536-svg/ai-resume-screening-system](https://github.com/rakeshmeesala95536-svg/ai-resume-screening-system)
