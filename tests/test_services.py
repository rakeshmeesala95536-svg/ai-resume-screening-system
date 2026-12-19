import tempfile
import unittest
import uuid
from datetime import datetime, timezone
from pathlib import Path

import pymupdf
from docx import Document

from app.models.candidate import Candidate
from app.models.job_description import JobDescription
from app.models.resume import Resume
from app.services.matcher import (
    evaluate_candidate_job_match,
    match_candidate_to_jobs,
    rank_candidates_for_job,
)
from app.services.resume_analyzer import extract_education, extract_experience
from app.services.resume_parser import extract_resume_text
from app.services.skill_extractor import extract_skills


class SkillExtractorTests(unittest.TestCase):
    def test_extracts_canonical_aliases_without_partial_word_false_positives(self):
        text = (
            "Built RESTful APIs using Python, FastAPI, ReactJS, NodeJS, "
            "postgres, and sklearn. Avoid partial word matches inside JavaScript."
        )
        skills = extract_skills(text)
        self.assertIn("Python", skills)
        self.assertIn("FastAPI", skills)
        self.assertIn("REST APIs", skills)
        self.assertIn("React", skills)
        self.assertIn("Node.js", skills)
        self.assertIn("PostgreSQL", skills)
        self.assertIn("Scikit-learn", skills)
        self.assertNotIn("Java", skills)

    def test_empty_text_returns_empty_skills(self):
        self.assertEqual(extract_skills(""), [])


class ResumeAnalyzerTests(unittest.TestCase):
    def test_extract_education_from_section(self):
        text = (
            "EDUCATION\n"
            "B.Tech in Computer Science and Engineering\n"
            "Example Institute of Technology, Hyderabad\n"
            "Expected Graduation: 2026 | CGPA: 8.75\n"
            "TECHNICAL SKILLS\n"
            "Python, FastAPI\n"
        )
        edu = extract_education(text)
        self.assertEqual(edu["degree"], "B.Tech in Computer Science and Engineering")
        self.assertEqual(edu["college"], "Example Institute of Technology, Hyderabad")
        self.assertEqual(edu["graduation_year"], 2026)
        self.assertEqual(edu["cgpa"], 8.75)

    def test_extract_experience_merges_overlapping_intervals(self):
        text = (
            "Software Engineer\n"
            "Jan 2022 - Dec 2023\n"
            "Part-time Consultant\n"
            "Jun 2023 - Jun 2024\n"
        )
        exp = extract_experience(text)
        # Jan 2022 through Jun 2024 inclusive = 30 months = 2.5 years
        self.assertEqual(exp["experience_years"], 2.5)
        self.assertEqual(len(exp["employment_dates"]), 2)

    def test_extract_experience_handles_empty_text(self):
        self.assertEqual(
            extract_experience("No dates here"),
            {"experience_years": 0.0, "employment_dates": []},
        )


class ResumeParserTests(unittest.TestCase):
    def test_extract_text_from_pdf_and_docx(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            tmp = Path(tmpdir)

            pdf_path = tmp / "sample.pdf"
            doc = pymupdf.open()
            page = doc.new_page()
            page.insert_text(
                (72, 72),
                "EDUCATION\nB.Tech in Computer Science\nExample University\n"
                "CGPA: 8.5\nSkills: Python, FastAPI, PostgreSQL, Docker\n",
            )
            doc.save(pdf_path)
            doc.close()

            extracted_pdf = extract_resume_text(str(pdf_path))
            self.assertIn("Python", extracted_pdf)
            self.assertIn("B.Tech", extracted_pdf)

            docx_path = tmp / "sample.docx"
            docx_doc = Document()
            docx_doc.add_paragraph("Backend Engineer")
            table = docx_doc.add_table(rows=1, cols=2)
            table.cell(0, 0).text = "Python, FastAPI"
            table.cell(0, 1).text = "PostgreSQL, Docker"
            docx_doc.save(docx_path)

            extracted_docx = extract_resume_text(str(docx_path))
            self.assertIn("Backend Engineer", extracted_docx)
            self.assertIn("Python, FastAPI", extracted_docx)
            self.assertIn("PostgreSQL, Docker", extracted_docx)

    def test_corrupt_pdf_raises_value_error(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            bad_pdf = Path(tmpdir) / "bad.pdf"
            bad_pdf.write_bytes(b"not-a-valid-pdf")
            with self.assertRaises(ValueError):
                extract_resume_text(str(bad_pdf))


class MatchingEngineTests(unittest.TestCase):
    def _make_candidate(
        self,
        name: str,
        skills: list[str],
        experience_years: int,
    ) -> Candidate:
        return Candidate(
            id=uuid.uuid4(),
            full_name=name,
            email=f"{name.lower().replace(' ', '.')}@example.com",
            skills=skills,
            experience_years=experience_years,
        )

    def _make_job(
        self,
        title: str,
        required_skills: list[str],
        min_experience_years: float | None,
    ) -> JobDescription:
        return JobDescription(
            id=uuid.uuid4(),
            job_title=title,
            company_name="Acme Corp",
            description="Backend role",
            required_skills=required_skills,
            min_experience_years=min_experience_years,
            created_at=datetime.now(timezone.utc),
        )

    def test_standard_70_30_weighted_score_and_aliases(self):
        candidate = self._make_candidate(
            "Alice",
            skills=["python", "fastapi", "postgres", "ReactJS"],
            experience_years=2,
        )
        job = self._make_job(
            "Backend Dev",
            required_skills=["Python", "FastAPI", "PostgreSQL", "Docker"],
            min_experience_years=4.0,
        )
        result = evaluate_candidate_job_match(candidate, [], job)
        # 3/4 skills = 75.0%, 2/4 yrs exp = 50.0%
        # 0.7 * 75.0 + 0.3 * 50.0 = 52.5 + 15.0 = 67.5
        self.assertEqual(result.skill_score, 75.0)
        self.assertEqual(result.experience_score, 50.0)
        self.assertEqual(result.match_score, 67.5)
        self.assertEqual(result.matched_skills, ["Python", "FastAPI", "PostgreSQL"])
        self.assertEqual(result.missing_skills, ["Docker"])
        self.assertEqual(result.extra_skills, ["React"])
        self.assertEqual(result.experience_comparison.status, "partial_match")
        self.assertEqual(result.experience_comparison.gap_years, 2.0)
        self.assertNotIn("Ã—", result.explanation)
        self.assertIn("times", result.explanation)

    def test_uses_higher_resume_experience_when_profile_is_lower(self):
        candidate = self._make_candidate("Bob", ["Python", "SQL"], 0)
        resume = Resume(
            id=uuid.uuid4(),
            original_filename="bob.pdf",
            saved_filename="bob.pdf",
            file_path="uploads/resumes/bob.pdf",
            extracted_text="",
            education={},
            experience={"experience_years": 3.0, "employment_dates": []},
            candidate_id=candidate.id,
        )
        job = self._make_job("Python Dev", ["Python", "SQL"], 2.0)
        result = evaluate_candidate_job_match(candidate, [resume], job)
        self.assertEqual(result.experience_comparison.candidate_experience_years, 3.0)
        self.assertEqual(result.experience_score, 100.0)
        self.assertEqual(result.match_score, 100.0)

    def test_handles_missing_experience_requirement_safely(self):
        candidate = self._make_candidate("Charlie", ["Python"], 1)
        job = self._make_job("Python Intern", ["Python", "FastAPI"], None)
        result = evaluate_candidate_job_match(candidate, [], job)
        self.assertEqual(result.skill_score, 50.0)
        self.assertIsNone(result.experience_score)
        self.assertEqual(result.applied_skill_weight, 1.0)
        self.assertEqual(result.applied_experience_weight, 0.0)
        self.assertEqual(result.match_score, 50.0)
        self.assertEqual(result.experience_comparison.status, "not_specified")

    def test_handles_empty_skills_and_empty_job_criteria_safely(self):
        empty_candidate = self._make_candidate("Empty", [], 0)
        job_with_req = self._make_job("Backend", ["Python", "SQL"], 2.0)
        r1 = evaluate_candidate_job_match(empty_candidate, [], job_with_req)
        self.assertEqual(r1.match_score, 0.0)
        self.assertEqual(r1.missing_skills, ["Python", "SQL"])

        job_no_skills_no_exp = self._make_job("Generalist", [], None)
        r2 = evaluate_candidate_job_match(empty_candidate, [], job_no_skills_no_exp)
        self.assertEqual(r2.match_score, 0.0)
        self.assertEqual(r2.skill_score, 0.0)
        self.assertIsNone(r2.experience_score)
        self.assertEqual(r2.applied_skill_weight, 0.0)
        self.assertEqual(r2.applied_experience_weight, 0.0)

        job_no_skills_with_exp = self._make_job("Manager", [], 2.0)
        experienced = self._make_candidate("Dana", [], 2)
        r3 = evaluate_candidate_job_match(experienced, [], job_no_skills_with_exp)
        self.assertEqual(r3.skill_score, 0.0)
        self.assertEqual(r3.experience_score, 100.0)
        self.assertEqual(r3.applied_skill_weight, 0.0)
        self.assertEqual(r3.applied_experience_weight, 1.0)
        self.assertEqual(r3.match_score, 100.0)
        self.assertIn("100% on experience", r3.explanation)

    def test_ranking_orders_highest_match_first_with_tie_breakers(self):
        job = self._make_job("API Engineer", ["Python", "FastAPI", "SQL"], 2.0)
        c1 = self._make_candidate("Low Match", ["SQL"], 0)
        c2 = self._make_candidate("Top Match", ["Python", "FastAPI", "SQL"], 3)
        c3 = self._make_candidate("Mid Match", ["Python", "FastAPI"], 2)

        ranking = rank_candidates_for_job(job, [c1, c2, c3], {})
        self.assertEqual(
            [r.full_name for r in ranking.ranked_candidates],
            ["Top Match", "Mid Match", "Low Match"],
        )
        self.assertEqual([r.rank for r in ranking.ranked_candidates], [1, 2, 3])
        self.assertGreater(
            ranking.ranked_candidates[0].match_score,
            ranking.ranked_candidates[1].match_score,
        )

    def test_match_candidate_to_multiple_jobs(self):
        candidate = self._make_candidate("Eve", ["Python", "FastAPI"], 2)
        j1 = self._make_job("Frontend", ["React", "CSS"], 2.0)
        j2 = self._make_job("Backend", ["Python", "FastAPI"], 2.0)
        res = match_candidate_to_jobs(candidate, [], [j1, j2])
        self.assertEqual(res.total_jobs, 2)
        self.assertEqual(res.matches[0].job_title, "Backend")
        self.assertEqual(res.matches[0].match_score, 100.0)
        self.assertEqual(res.matches[1].job_title, "Frontend")
        self.assertEqual(res.matches[1].match_score, 30.0)


if __name__ == "__main__":
    unittest.main()
