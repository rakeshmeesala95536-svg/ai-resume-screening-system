
import os
import uuid
from pathlib import Path

from fastapi import APIRouter, UploadFile, File, HTTPException

router = APIRouter()

# Maximum allowed file size: 5 MB
MAX_FILE_SIZE = 5 * 1024 * 1024

# Directory where resumes will be stored
UPLOAD_DIR = Path("uploads/resumes")


@router.post("/upload")
async def upload_resume(file: UploadFile = File(...)):

    # Check allowed file extensions
    allowed_extensions = {".pdf", ".docx"}
    file_extension = Path(file.filename).suffix.lower()

    if file_extension not in allowed_extensions:
        raise HTTPException(
            status_code=400,
            detail="Only PDF and DOCX files are allowed"
        )

    # Read the uploaded file
    contents = await file.read()

    # Check file size
    if len(contents) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=400,
            detail="File size must not exceed 5 MB"
        )

    # Generate a unique filename
    unique_filename = f"{uuid.uuid4()}{file_extension}"

    # Create upload directory if it doesn't exist
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

    # Save the file
    file_path = UPLOAD_DIR / unique_filename

    try:
        file_path.write_bytes(contents)
    except OSError:
        raise HTTPException(
            status_code=500,
            detail="Unable to save the uploaded file"
        )
    finally:
        await file.close()

    return {
        "message": "Resume uploaded successfully",
        "original_filename": file.filename,
        "saved_filename": unique_filename
    }
