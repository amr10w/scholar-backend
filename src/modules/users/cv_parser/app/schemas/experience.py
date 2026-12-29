from typing import List, Optional

from pydantic import BaseModel, Field


class ExperienceEntry(BaseModel):
    position: Optional[str] = None
    company: Optional[str] = None
    institution: Optional[str] = None
    work_email: Optional[str] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    still_working: Optional[bool] = None
    domains: List[str] = Field(default_factory=list)
    supervisor_name: Optional[str] = None
    description: Optional[str] = None
