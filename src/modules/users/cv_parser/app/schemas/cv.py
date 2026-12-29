from typing import List, Literal, Optional

from pydantic import BaseModel, Field

from app.schemas.common import Location, Skill
from app.schemas.education import Education
from app.schemas.experience import ExperienceEntry


class PersonalInformation(BaseModel):
    full_name: Optional[str] = None
    university_email: Optional[str] = None
    gender: Optional[Literal["male", "female", "other"]] = None
    location: Location = Field(default_factory=Location)


class TrainingProgram(BaseModel):
    program: Literal["iti", "nti"]
    track: Optional[str] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None


class CourseEntry(BaseModel):
    course_name: Optional[str] = None
    platform: Optional[str] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    domain: Optional[str] = None
    project_title: Optional[str] = None
    github_url: Optional[str] = None
    details: Optional[str] = None


class PersonalProjectEntry(BaseModel):
    project_title: Optional[str] = None
    github_url: Optional[str] = None
    domain: Optional[str] = None
    details: Optional[str] = None


class GraduationProjectInfo(BaseModel):
    title: Optional[str] = None
    university: Optional[str] = None
    graduation_year: Optional[int] = None
    domain: Optional[str] = None
    link: Optional[str] = None
    supervisor1: Optional[str] = None
    supervisor2: Optional[str] = None
    peers: Optional[int] = None
    sponsored: Optional[bool] = None
    company_name: Optional[str] = None
    company_mentor: Optional[str] = None
    details: Optional[str] = None


class SupervisorInfo(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None


class PostgraduateDegree(BaseModel):
    active: Optional[bool] = None
    status: Optional[Literal["in_progress", "completed"]] = None
    thesis_title: Optional[str] = None
    keywords: List[str] = Field(default_factory=list)
    research_area: Optional[str] = None
    university: Optional[str] = None
    department: Optional[str] = None
    supervisors: List[SupervisorInfo] = Field(default_factory=list)


class PostgraduateResearchInfo(BaseModel):
    masters: Optional[PostgraduateDegree] = None
    phd: Optional[PostgraduateDegree] = None


class AmbiguousNote(BaseModel):
    field: str
    reason: str


class CVProfile(BaseModel):
    personal_information: PersonalInformation = Field(default_factory=PersonalInformation)
    education: List[Education] = Field(default_factory=list)
    work_experience: List[ExperienceEntry] = Field(default_factory=list)
    internships: List[ExperienceEntry] = Field(default_factory=list)
    research_experience: List[ExperienceEntry] = Field(default_factory=list)
    training_programs: List[TrainingProgram] = Field(default_factory=list)
    courses: List[CourseEntry] = Field(default_factory=list)
    personal_projects: List[PersonalProjectEntry] = Field(default_factory=list)
    graduation_project: Optional[GraduationProjectInfo] = None
    postgraduate_research: Optional[PostgraduateResearchInfo] = None
    skills: List[Skill] = Field(default_factory=list)
    online_profiles: List[str] = Field(default_factory=list)
    ambiguities: List[AmbiguousNote] = Field(default_factory=list)
