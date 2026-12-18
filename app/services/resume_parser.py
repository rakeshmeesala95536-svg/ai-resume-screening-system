
import pymupdf
from docx import Document
from pathlib import Path


TESSDATA_PATH = r"C:\Program Files\Tesseract-OCR\tessdata"




def extract_text_from_pdf(file_path: str) -> str:
    """Extract PDF text using normal extraction with OCR fallback."""

    extracted_pages = []

    with pymupdf.open(file_path) as pdf:
        for page in pdf:

            # First, extract normal PDF text.
            normal_text = page.get_text("text").strip()

            education_indicators = [
                "education",
                "b.tech",
                "b.e.",
                "degree",
                "cgpa",
                "university",
                "college",
            ]

            normal_lower = normal_text.lower()

            needs_ocr = (
                len(normal_text) < 100
                or not any(
                    indicator in normal_lower
                    for indicator in education_indicators
                )
            )

            if needs_ocr:
                try:
                    text_page = page.get_textpage_ocr(
                        language="eng",
                        dpi=300,
                        full=True,
                        tessdata=TESSDATA_PATH,
                    )

                    ocr_text = page.get_text(
                        textpage=text_page
                    ).strip()

                    ocr_lower = ocr_text.lower()

                    # Check whether OCR recovered education details.
                    ocr_has_education = (
                        "education" in ocr_lower
                        and any(
                            indicator in ocr_lower
                            for indicator in [
                                "b.tech",
                                "b.e.",
                                "degree",
                            ]
                        )
                    )

                    normal_has_education = (
                        "education" in normal_lower
                        and any(
                            indicator in normal_lower
                            for indicator in [
                                "b.tech",
                                "b.e.",
                                "degree",
                            ]
                        )
                    )

                    # Prefer OCR if it recovers missing education.
                    if ocr_has_education and not normal_has_education:
                        normal_text = ocr_text

                    elif len(ocr_text) > len(normal_text):
                        normal_text = ocr_text

                except Exception as error:
                    raise RuntimeError(
                        f"OCR failed on a PDF page: {error}"
                    ) from error

            extracted_pages.append(normal_text)

    return "\n\n".join(extracted_pages).strip()



def extract_text_from_docx(file_path: str) -> str:
    """Extract text from a DOCX resume."""

    document = Document(file_path)

    paragraphs = [
        paragraph.text
        for paragraph in document.paragraphs
        if paragraph.text.strip()
    ]

    return "\n".join(paragraphs).strip()


def extract_resume_text(file_path: str) -> str:
    """Extract text based on the resume file extension."""

    extension = Path(file_path).suffix.lower()

    if extension == ".pdf":
        return extract_text_from_pdf(file_path)

    elif extension == ".docx":
        return extract_text_from_docx(file_path)

    else:
        raise ValueError("Unsupported resume format")
