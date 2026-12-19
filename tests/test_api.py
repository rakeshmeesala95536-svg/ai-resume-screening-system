import io
import tempfile
import unittest
import uuid
from pathlib import Path

import pymupdf
from docx import Document
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

import app.api.resumes as resumes_api
from app.database.session import engine, get_db
from app.main import app


class ApiIntegrationTests(unittest.TestCase):
    """End-to-end API tests backed by rolled-back PostgreSQL transactions."""

    def setUp(self):
        self.connection = engine.connect()
        self.transaction = self.connection.begin()
        self.db = Session(
            bind=self.connection,
            join_transaction_mode="create_savepoint",
        )

        def override_get_db():
            try:
                yield self.db
            finally:
                pass

        app.dependency_overrides[get_db] = override_get_db

        self._orig_upload_dir = resumes_api.UPLOAD_DIR
        self._tmp_dir = tempfile.TemporaryDirectory()
        resumes_api.UPLOAD_DIR = Path(self._tmp_dir.name)

        self.client = TestClient(app)

    def tearDown(self):
        app.dependency_overrides.clear()
        resumes_api.UPLOAD_DIR = self._orig_upload_dir
        self._tmp_dir.cleanup()
        self.db.close()
        self.transaction.rollback()
        self.connection.close()

    def _build_pdf_bytes(self, text: str) -> bytes:
        doc = pymupdf.open()
        page = doc.new_page()
        page.insert_text((72, 72), text)
        data = doc.tobytes()
        doc.close()
        return data

    def _build_docx_bytes(self, lines: list[str]) -> bytes:
        doc = Document()
        for line in lines:
            doc.add_paragraph(line)
        buf = io.BytesIO()
        doc.save(buf)
        return buf.getvalue()

    def test_auth_register_login_and_me_flow(self):
        email = f"recruiter.{uuid.uuid4().hex[:8]}@example.com"
        password = "StrongPassword123!"

        reg_res = self.client.post(
            "/auth/register",
            json={
                "full_name": "Test Recruiter",
                "email": email,
                "password": password,
            },
        )
        self.assertEqual(reg_res.status_code, 201, reg_res.text)
        self.assertEqual(reg_res.json()["email"], email)

        dup_res = self.client.post(
            "/auth/register",
            json={
                "full_name": "Test Recruiter",
                "email": email,
                "password": password,
            },
        )
        self.assertEqual(dup_res.status_code, 409)

        login_res = self.client.post(
            "/auth/login",
            json={"email": email, "password": password},
        )
        self.assertEqual(login_res.status_code, 200, login_res.text)
        token = login_res.json()["access_token"]
        self.assertTrue(token)

        me_res = self.client.get(
            "/auth/me",
            headers={"Authorization": f"Bearer {token}"},
        )
        self.assertEqual(me_res.status_code, 200, me_res.text)
        self.assertEqual(me_res.json()["email"], email)

        unauth_res = self.client.get("/auth/me")
        self.assertEqual(unauth_res.status_code, 401)

    def test_full_screening_workflow_candidates_resumes_jobs_and_matching(self):
        # 1. Create two candidates
        c1_res = self.client.post(
            "/candidates",
            json={
                "full_name": "Priya Sharma",
                "email": "priya.sharma@example.com",
                "skills": ["Python"],
                "experience_years": 1,
            },
        )
        self.assertEqual(c1_res.status_code, 201, c1_res.text)
        c1_id = c1_res.json()["id"]

        c2_res = self.client.post(
            "/candidates",
            json={
                "full_name": "Arjun Mehta",
                "email": "arjun.mehta@example.com",
                "skills": ["HTML", "CSS"],
                "experience_years": 1,
            },
        )
        self.assertEqual(c2_res.status_code, 201, c2_res.text)
        c2_id = c2_res.json()["id"]

        # 2. Upload PDF resume for candidate 1
        pdf_bytes = self._build_pdf_bytes(
            "EDUCATION\n"
            "B.Tech in Computer Science\n"
            "National Institute of Technology\n"
            "Graduation: 2023 | CGPA: 8.9\n"
            "EXPERIENCE\n"
            "Backend Developer Jan 2023 - Dec 2025\n"
            "SKILLS\n"
            "Python, FastAPI, PostgreSQL, Docker, Git\n"
        )
        upload_pdf = self.client.post(
            f"/resumes/upload?candidate_id={c1_id}",
            files={"file": ("priya_resume.pdf", pdf_bytes, "application/pdf")},
        )
        self.assertEqual(upload_pdf.status_code, 200, upload_pdf.text)
        upload_data = upload_pdf.json()
        self.assertIn("FastAPI", upload_data["extracted_skills"])
        self.assertIn("PostgreSQL", upload_data["extracted_skills"])
        self.assertEqual(upload_data["education"]["cgpa"], 8.9)
        self.assertEqual(upload_data["experience"]["experience_years"], 3.0)

        # 3. Upload DOCX resume for candidate 2
        docx_bytes = self._build_docx_bytes(
            [
                "Frontend Engineer",
                "Jan 2024 - Dec 2024",
                "Skills: React, JavaScript, HTML, CSS, Git",
            ]
        )
        upload_docx = self.client.post(
            f"/resumes/upload?candidate_id={c2_id}",
            files={
                "file": (
                    "arjun_resume.docx",
                    docx_bytes,
                    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                )
            },
        )
        self.assertEqual(upload_docx.status_code, 200, upload_docx.text)
        self.assertIn("React", upload_docx.json()["extracted_skills"])

        # Verify read endpoints for candidates and resumes
        get_c1 = self.client.get(f"/candidates/{c1_id}")
        self.assertEqual(get_c1.status_code, 200)
        self.assertIn("Docker", get_c1.json()["skills"])

        cand_resumes = self.client.get(f"/resumes/candidate/{c1_id}")
        self.assertEqual(cand_resumes.status_code, 200)
        self.assertEqual(len(cand_resumes.json()), 1)

        # 4. Create a Job Description
        job_res = self.client.post(
            "/job-descriptions/",
            json={
                "job_title": "Senior Python API Engineer",
                "company_name": "CloudScale AI",
                "description": (
                    "We need a backend engineer experienced in Python, FastAPI, "
                    "PostgreSQL, Docker, and Git for building scalable microservices."
                ),
                "min_experience_years": 2.0,
            },
        )
        self.assertEqual(job_res.status_code, 201, job_res.text)
        job_id = job_res.json()["id"]
        self.assertEqual(
            set(job_res.json()["required_skills"]),
            {"Python", "FastAPI", "PostgreSQL", "Docker", "Git"},
        )

        # 5. Match selected candidates against the job via POST
        match_post = self.client.post(
            f"/matching/jobs/{job_id}",
            json={"candidate_ids": [c1_id, c2_id]},
        )
        self.assertEqual(match_post.status_code, 200, match_post.text)
        ranked = match_post.json()["ranked_candidates"]
        self.assertEqual(len(ranked), 2)
        self.assertEqual(ranked[0]["candidate_id"], c1_id)
        self.assertEqual(ranked[0]["match_score"], 100.0)
        self.assertEqual(ranked[0]["rank"], 1)
        self.assertEqual(ranked[1]["candidate_id"], c2_id)
        # c2 has Git (1/5 = 20% skills) + 1/2 yrs = 50% exp => 0.7*20 + 0.3*50 = 29.0
        self.assertEqual(ranked[1]["match_score"], 29.0)
        self.assertEqual(ranked[1]["matched_skills"], ["Git"])
        self.assertEqual(
            ranked[1]["missing_skills"],
            ["Python", "FastAPI", "PostgreSQL", "Docker"],
        )

        # 6. Retrieve ranked candidates via GET with min_score filter
        ranked_get = self.client.get(
            f"/matching/jobs/{job_id}/ranked?min_score=50"
        )
        self.assertEqual(ranked_get.status_code, 200, ranked_get.text)
        returned_items = ranked_get.json()["ranked_candidates"]
        returned_ids = [item["candidate_id"] for item in returned_items]
        self.assertIn(c1_id, returned_ids)
        self.assertNotIn(c2_id, returned_ids)
        scores = [item["match_score"] for item in returned_items]
        self.assertEqual(scores, sorted(scores, reverse=True))

        # 7. Retrieve individual candidate matching results across jobs
        ind_res = self.client.get(f"/matching/candidates/{c1_id}")
        self.assertEqual(ind_res.status_code, 200, ind_res.text)
        self.assertGreaterEqual(ind_res.json()["total_jobs"], 1)

        pair_res = self.client.get(
            f"/matching/jobs/{job_id}/candidates/{c2_id}"
        )
        self.assertEqual(pair_res.status_code, 200, pair_res.text)
        self.assertEqual(pair_res.json()["match_score"], 29.0)

        # Verify custom weights (50/50) on POST /matching/jobs/{job_id}
        custom_post = self.client.post(
            f"/matching/jobs/{job_id}",
            json={
                "candidate_ids": [c2_id],
                "skill_weight": 0.5,
                "experience_weight": 0.5,
            },
        )
        self.assertEqual(custom_post.status_code, 200, custom_post.text)
        # c2: 20% skill, 50% exp => 0.5*20 + 0.5*50 = 35.0
        self.assertEqual(
            custom_post.json()["ranked_candidates"][0]["match_score"], 35.0
        )

        # Verify list/detail endpoints
        self.assertEqual(self.client.get("/").status_code, 200)
        self.assertEqual(self.client.get("/candidates").status_code, 200)
        self.assertEqual(self.client.get("/resumes/").status_code, 200)
        resume_id = upload_data["resume_id"]
        self.assertEqual(
            self.client.get(f"/resumes/{resume_id}").status_code, 200
        )
        self.assertEqual(
            self.client.get("/job-descriptions/").status_code, 200
        )
        self.assertEqual(
            self.client.get(f"/job-descriptions/{job_id}").status_code, 200
        )

    def test_upload_validation_and_404_error_handling(self):
        c_res = self.client.post(
            "/candidates",
            json={
                "full_name": "Validation User",
                "email": "val@example.com",
                "skills": ["Python"],
                "experience_years": 0,
            },
        )
        cid = c_res.json()["id"]

        bad_ext = self.client.post(
            f"/resumes/upload?candidate_id={cid}",
            files={"file": ("notes.txt", b"hello", "text/plain")},
        )
        self.assertEqual(bad_ext.status_code, 400)

        empty_pdf = self.client.post(
            f"/resumes/upload?candidate_id={cid}",
            files={"file": ("empty.pdf", b"", "application/pdf")},
        )
        self.assertEqual(empty_pdf.status_code, 400)

        corrupt_pdf = self.client.post(
            f"/resumes/upload?candidate_id={cid}",
            files={"file": ("corrupt.pdf", b"not a pdf", "application/pdf")},
        )
        self.assertEqual(corrupt_pdf.status_code, 400)

        missing_id = uuid.uuid4()
        self.assertEqual(
            self.client.get(f"/candidates/{missing_id}").status_code, 404
        )
        self.assertEqual(
            self.client.get(f"/job-descriptions/{missing_id}").status_code, 404
        )
        self.assertEqual(
            self.client.get(f"/matching/jobs/{missing_id}/ranked").status_code,
            404,
        )
        self.assertEqual(
            self.client.get(f"/matching/candidates/{missing_id}").status_code,
            404,
        )
        self.assertEqual(
            self.client.get(f"/resumes/{missing_id}").status_code, 404
        )
        self.assertEqual(
            self.client.get(
                f"/matching/jobs/{missing_id}/ranked"
                "?skill_weight=0&experience_weight=0"
            ).status_code,
            422,
        )
        self.assertEqual(
            self.client.post(
                f"/matching/jobs/{missing_id}",
                json={"candidate_ids": [cid]},
            ).status_code,
            404,
        )


if __name__ == "__main__":
    unittest.main()
