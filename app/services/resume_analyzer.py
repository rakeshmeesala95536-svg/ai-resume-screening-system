import re
from datetime import date


def extract_education(text: str) -> dict:
    """Extract structured education details from resume text."""

    education = {
        "degree": None,
        "college": None,
        "graduation_year": None,
        "cgpa": None,
    }

    # Normalize whitespace while preserving line boundaries.
    lines = [
        re.sub(r"\s+", " ", line).strip()
        for line in text.splitlines()
        if line.strip()
    ]

    # Find the education section.
    education_start = None
    education_end = len(lines)

    section_pattern = re.compile(r"^EDUCATION$", re.IGNORECASE)

    heading_pattern = re.compile(
        r"^(TECHNICAL SKILLS|PROJECTS|ACHIEVEMENTS|"
        r"CERTIFICATIONS(?:\s*&\s*LEARNING)?|"
        r"RELEVANT COURSEWORK|SOFT SKILLS|EXPERIENCE)$",
        re.IGNORECASE,
    )

    for index, line in enumerate(lines):
        if section_pattern.match(line):
            education_start = index
            break

    if education_start is not None:
        for index in range(education_start + 1, len(lines)):
            if heading_pattern.match(lines[index]):
                education_end = index
                break

        education_lines = lines[
            education_start + 1:education_end
        ]
    else:
        # Fallback when the resume has no explicit EDUCATION heading.
        education_lines = lines

    education_text = "\n".join(education_lines)

    # Extract degree.
    degree_pattern = re.compile(
        r"\b(B\.?\s*Tech|B\.?\s*E\.?|B\.?\s*Sc|B\.?\s*Com|"
        r"M\.?\s*Tech|M\.?\s*E\.?|M\.?\s*Sc|MBA|Ph\.?\s*D)\b"
        r"(?:\s+in\s+[A-Za-z &]+)?",
        re.IGNORECASE,
    )

    degree_match = degree_pattern.search(education_text)

    if degree_match:
        education["degree"] = re.sub(
            r"\s+", " ", degree_match.group(0)
        ).strip()

    # Extract graduation year only from education section.
    year_pattern = re.compile(
        r"(?:graduation|graduating|expected graduation|passing year)"
        r"\s*[:\-|]?\s*(20\d{2})",
        re.IGNORECASE,
    )

    year_match = year_pattern.search(education_text)

    if year_match:
        education["graduation_year"] = int(
            year_match.group(1)
        )

    # Fallback: find a year near the degree.
    if education["graduation_year"] is None:
        year_match = re.search(
            r"\b(20\d{2})\b",
            education_text,
        )

        if year_match:
            education["graduation_year"] = int(
                year_match.group(1)
            )

    # Extract CGPA.
    cgpa_pattern = re.compile(
        r"\b(?:CGPA|GPA)\s*[:\-|]?\s*"
        r"(\d{1,2}(?:\.\d+)?)",
        re.IGNORECASE,
    )

    cgpa_match = cgpa_pattern.search(education_text)

    if cgpa_match:
        education["cgpa"] = float(cgpa_match.group(1))

    # Extract college or university.
    college_pattern = re.compile(
        r"^(.+\b(?:College|University|Institute)\b.*)$",
        re.IGNORECASE,
    )

    for line in education_lines:
        college_match = college_pattern.search(line)

        if college_match:
            education["college"] = (
                college_match.group(1).strip(" |,-")
            )
            break

    return education


def extract_experience(text: str) -> dict:
    """Extract employment dates and calculate non-overlapping experience."""

    experience = {
        "experience_years": 0,
        "employment_dates": [],
    }

    month_pattern = (
        r"Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|"
        r"May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|"
        r"Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?"
    )

    date_pattern = re.compile(
        rf"\b({month_pattern})\s+(\d{{4}})\s*[-–—]\s*"
        rf"((?:{month_pattern})\s+\d{{4}}|Present|Current)\b",
        re.IGNORECASE,
    )

    month_numbers = {
        "jan": 1, "feb": 2, "mar": 3, "apr": 4,
        "may": 5, "jun": 6, "jul": 7, "aug": 8,
        "sep": 9, "oct": 10, "nov": 11, "dec": 12,
    }

    intervals = []

    for match in date_pattern.finditer(text):
        start_month = month_numbers[match.group(1)[:3].lower()]
        start_year = int(match.group(2))
        end_text = match.group(3)

        start = start_year * 12 + start_month - 1

        if end_text.lower() in {"present", "current"}:
            end = date.today().year * 12 + date.today().month - 1
        else:
            end_month_text, end_year_text = end_text.split()
            end_month = month_numbers[end_month_text[:3].lower()]
            end_year = int(end_year_text)

            end = end_year * 12 + end_month - 1

        if end < start:
            continue

        intervals.append((start, end))
        experience["employment_dates"].append(match.group(0))

    intervals.sort()

    total_months = 0

    if intervals:
        current_start, current_end = intervals[0]

        for start, end in intervals[1:]:
            if start <= current_end + 1:
                current_end = max(current_end, end)
            else:
                total_months += current_end - current_start + 1
                current_start, current_end = start, end

        total_months += current_end - current_start + 1

    experience["experience_years"] = round(total_months / 12, 1)

    return experience
