import pytest
from pydantic import ValidationError

from app.ai.schema import response_schema
from app.schemas.cv import CVProfile
from app.services.cv_service import _normalize_profile


def test_empty_profile_valid():
    profile = CVProfile.model_validate({})
    assert profile.education == []
    assert profile.skills == []
    assert profile.training_programs == []
    assert profile.courses == []
    assert profile.personal_projects == []
    assert profile.graduation_project is None
    assert profile.postgraduate_research is None
    assert profile.ambiguities == []
    assert profile.personal_information.full_name is None
    assert profile.personal_information.university_email is None
    assert profile.personal_information.gender is None
    assert profile.online_profiles == []


def test_full_sample_profile_valid():
    from tests.conftest import SAMPLE_PROFILE

    profile = CVProfile.model_validate(SAMPLE_PROFILE)
    assert profile.education[0].institution == "Zagazig University"
    assert profile.work_experience[0].position == "Machine Learning Engineer"
    assert profile.online_profiles[0] == "https://www.linkedin.com/in/example"


def test_extended_sections_valid():
    profile = CVProfile.model_validate(
        {
            "personal_information": {
                "full_name": "Nadia Mansour",
                "university_email": "nadia@cu.edu.eg",
                "gender": "female",
                "location": {"city": "Cairo", "country": "Egypt"},
            },
            "education": [
                {
                    "institution": "Cairo University",
                    "faculty": "Faculty of Engineering",
                    "department": "Electronics & Communications",
                    "graduation_year": 2025,
                }
            ],
            "work_experience": [
                {
                    "position": "Digital Verification Engineer",
                    "company": "Siemens EDA",
                    "work_email": "nadia@siemens.example.com",
                    "start_date": "2025-07",
                    "still_working": True,
                    "domains": ["VLSI", "Digital Verification"],
                }
            ],
            "internships": [
                {
                    "company": "Si-Vision",
                    "start_date": "2024-07",
                    "end_date": "2024-09",
                    "domains": ["Analog Design"],
                    "supervisor_name": "Eng. Karim",
                }
            ],
            "training_programs": [
                {
                    "program": "iti",
                    "track": "Digital IC Design",
                    "start_date": "2024-10",
                    "end_date": "2025-06",
                },
                {
                    "program": "nti",
                    "track": "Embedded Linux",
                    "start_date": "2024-02",
                    "end_date": "2024-04",
                },
            ],
            "courses": [
                {
                    "course_name": "VLSI CAD Part I",
                    "platform": "Coursera",
                    "start_date": "2024-01",
                    "end_date": "2024-03",
                    "domain": "VLSI",
                    "project_title": "Logic Synthesizer",
                    "github_url": "https://github.com/nadia/vlsi-cad",
                    "details": "BDD-based logic synthesis",
                }
            ],
            "personal_projects": [
                {
                    "project_title": "RISC-V Core",
                    "github_url": "https://github.com/nadia/riscv",
                    "domain": "Computer Architecture",
                    "details": "5-stage pipelined RV32I processor",
                }
            ],
            "graduation_project": {
                "title": "Low-Power AI Accelerator",
                "university": "Cairo University",
                "graduation_year": 2025,
                "domain": "ASIC",
                "link": "https://github.com/nadia/grad-project",
                "supervisor1": "Dr. Ahmed Hassan",
                "peers": 5,
                "sponsored": True,
                "company_name": "ACME Chips",
                "company_mentor": "Eng. Tarek",
                "details": "Designed 28nm CNN accelerator",
            },
            "postgraduate_research": {
                "masters": {
                    "active": True,
                    "status": "in_progress",
                    "thesis_title": "Quantized Transformers on FPGA",
                    "keywords": ["FPGA", "AI/ML"],
                    "research_area": "Hardware Acceleration",
                    "university": "Cairo University",
                    "department": "ECE",
                    "supervisors": [{"name": "Prof. Salma", "email": "salma@cu.edu.eg"}],
                }
            },
            "ambiguities": [
                {
                    "field": "internships.0.start_date",
                    "reason": "Date range 2024-2025 was shared between two internships.",
                }
            ],
        }
    )
    assert profile.personal_information.university_email == "nadia@cu.edu.eg"
    assert profile.personal_information.gender == "female"
    assert len(profile.training_programs) == 2
    assert profile.courses[0].course_name == "VLSI CAD Part I"
    assert profile.personal_projects[0].project_title == "RISC-V Core"
    assert profile.graduation_project is not None
    assert profile.graduation_project.title == "Low-Power AI Accelerator"
    assert profile.postgraduate_research is not None
    assert profile.postgraduate_research.masters is not None
    assert profile.postgraduate_research.masters.status == "in_progress"
    assert len(profile.ambiguities) == 1


def test_malformed_output_rejected():
    with pytest.raises(ValidationError):
        CVProfile.model_validate({"education": "I studied at MIT"})
    with pytest.raises(ValidationError):
        CVProfile.model_validate({"skills": [{"name": 123}]})
    with pytest.raises(ValidationError):
        CVProfile.model_validate({"education": [{"graduation_year": "twenty twenty five"}]})
    with pytest.raises(ValidationError):
        CVProfile.model_validate({"training_programs": [{"program": "unknown"}]})


def test_response_schema_requests_all_autofill_fields():
    schema = response_schema()
    assert set(schema["properties"]) == {
        "personal_information",
        "education",
        "work_experience",
        "internships",
        "research_experience",
        "training_programs",
        "courses",
        "personal_projects",
        "graduation_project",
        "postgraduate_research",
        "skills",
        "online_profiles",
        "ambiguities",
    }
    education = schema["$defs"]["Education"]["properties"]
    assert set(education) == {"institution", "faculty", "department", "graduation_year"}
    personal = schema["$defs"]["PersonalInformation"]["properties"]
    assert set(personal) == {"full_name", "university_email", "gender", "location"}


def test_multiple_records_preserved():
    profile = CVProfile.model_validate(
        {
            "education": [{"institution": "A"}, {"institution": "B"}, {"institution": "C"}],
            "work_experience": [{"company": "X"}, {"company": "Y"}],
        }
    )
    assert len(profile.education) == 3
    assert len(profile.work_experience) == 2


def test_skill_dedup_and_canonicalization():
    from tests.conftest import SAMPLE_PROFILE

    profile = _normalize_profile(CVProfile.model_validate(SAMPLE_PROFILE))
    names = [s.name for s in profile.skills]
    assert names == ["Python", "Verilog"]


def test_ongoing_end_dates_normalized_to_none():
    profile = _normalize_profile(
        CVProfile.model_validate(
            {
                "courses": [
                    {
                        "course_name": "Digital IC Design",
                        "start_date": "2025-01",
                        "end_date": "Present",
                    },
                    {
                        "course_name": "SystemVerilog UVM",
                        "start_date": "2025-02",
                        "end_date": "Ongoing",
                    },
                    {
                        "course_name": "Completed Course",
                        "start_date": "2024-01",
                        "end_date": "2024-05",
                    },
                ],
                "internships": [
                    {
                        "company": "Si-Vision",
                        "start_date": "2025-06",
                        "end_date": "Current",
                    }
                ],
                "work_experience": [
                    {
                        "company": "Siemens EDA",
                        "position": "DV Engineer",
                        "start_date": "2025-07",
                        "end_date": "Present",
                    }
                ],
            }
        )
    )
    assert profile.courses[0].end_date is None
    assert profile.courses[1].end_date is None
    assert profile.courses[2].end_date == "2024-05"
    assert profile.internships[0].end_date is None
    assert profile.work_experience[0].end_date is None
    assert profile.work_experience[0].still_working is True
