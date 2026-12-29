import { describe, expect, it } from "vitest";
import {
  cvToProfileSuggestions,
  cvToRegistrationAutofill,
} from "./cv-autofill";

describe("cvToRegistrationAutofill", () => {
  it("maps a full CV covering every new section and preserves original language", () => {
    const result = cvToRegistrationAutofill({
      personal_information: {
        full_name: "Nadia Mansour",
        university_email: "nadia@cu.edu.eg",
        gender: "female",
        location: { city: "Cairo", country: "Egypt" },
      },
      education: [
        {
          institution: "جامعة القاهرة",
          faculty: "Faculty of Engineering",
          department: "Electronics & Communications",
          graduation_year: 2025,
        },
      ],
      online_profiles: {
        "linkedin.com": ["https://linkedin.com/in/nadia"],
        "github.com": ["https://github.com/nadia"],
        "scholar.google.com": ["https://scholar.google.com/citations?user=123"],
      },
      skills: [{ name: "Python" }, { name: "VLSI" }, { name: "python" }],
      work_experience: [
        {
          position: "Digital Verification Engineer",
          company: "Siemens EDA",
          work_email: "nadia@siemens.example.com",
          start_date: "Jul 2025",
          end_date: null,
          still_working: true,
          domains: ["VLSI", "Digital Verification"],
        },
      ],
      internships: [
        {
          company: "Si-Vision",
          start_date: "2024-07",
          end_date: "2024-09",
          domains: ["Analog Design"],
          supervisor_name: "Eng. Karim",
        },
      ],
      training_programs: [
        {
          program: "iti",
          track: "Digital IC Design",
          start_date: "2024-10",
          end_date: "2025-06",
        },
        {
          program: "nti",
          track: "Embedded Linux",
          start_date: "02/2024",
          end_date: "04/2024",
        },
      ],
      courses: [
        {
          course_name: "VLSI CAD Part I",
          platform: "Coursera",
          start_date: "2024-01",
          end_date: "2024-03",
          domain: "VLSI",
          project_title: "Logic Synthesizer",
          github_url: "https://github.com/nadia/vlsi-cad",
          details: "BDD-based logic synthesis",
        },
      ],
      personal_projects: [
        {
          project_title: "RISC-V Core",
          github_url: "https://github.com/nadia/riscv",
          domain: "Computer Architecture",
          details: "5-stage pipelined RV32I processor",
        },
      ],
      graduation_project: {
        title: "Low-Power AI Accelerator",
        university: "Cairo University",
        graduation_year: 2025,
        domain: "ASIC",
        link: "https://github.com/nadia/grad-project",
        supervisor1: "Dr. Ahmed Hassan",
        supervisor2: "Dr. Mona Ali",
        peers: 5,
        sponsored: true,
        company_name: "ACME Chips",
        company_mentor: "Eng. Tarek",
        details: "28nm CNN accelerator",
      },
      postgraduate_research: {
        masters: {
          active: true,
          status: "in_progress",
          thesis_title: "Quantized Transformers on FPGA",
          keywords: ["FPGA", "AI/ML"],
          research_area: "Hardware Acceleration",
          university: "Cairo University",
          department: "ECE",
          supervisors: [{ name: "Prof. Salma", email: "salma@cu.edu.eg" }],
        },
        phd: {
          active: true,
          status: "completed",
          thesis_title: "Sub-threshold SRAM",
          university: "TUM",
          department: "ECE",
        },
      },
    });

    expect(result.reviewNotes).toEqual([]);
    expect(result.fields).toMatchObject({
      firstName: "Nadia",
      lastName: "Mansour",
      gender: "female",
      universityEmail: "nadia@cu.edu.eg",
      country: "Egypt",
      governorate: "Cairo",
      university: "جامعة القاهرة", // original language preserved
      faculty: "Faculty of Engineering",
      department: "Electronics & Communications",
      graduationYear: "2025",
      linkedinUrl: "https://linkedin.com/in/nadia",
      githubUrl: "https://github.com/nadia",
      scholarUrl: "https://scholar.google.com/citations?user=123",
      skills: ["Python", "VLSI"],
      itiActive: true,
      itiTrack: "Digital IC Design",
      itiStartDate: "2024-10",
      itiEndDate: "2025-06",
      ntiActive: true,
      ntiTrack: "Embedded Linux",
      ntiStartDate: "2024-02",
      ntiEndDate: "2024-04",
      gpTitle: "Low-Power AI Accelerator",
      gpSponsored: true,
      gpCompanyName: "ACME Chips",
      mastersActive: true,
      mastersStatus: "in_progress",
      msUniversity: "Cairo University",
      phdActive: true,
      phdStatus: "completed",
    });

    expect(result.fields.experience).toEqual([
      {
        company: "Siemens EDA",
        title: "Digital Verification Engineer",
        email: "nadia@siemens.example.com",
        startDate: "2025-07",
        stillWorking: true,
        endDate: "",
        domains: ["VLSI", "Digital Verification"],
      },
    ]);
    expect(result.fields.internships).toEqual([
      {
        companyName: "Si-Vision",
        startDate: "2024-07",
        endDate: "2024-09",
        domain: "Analog Design",
        supervisorName: "Eng. Karim",
      },
    ]);
    expect(result.fields.courses).toEqual([
      {
        courseName: "VLSI CAD Part I",
        platform: "Coursera",
        startDate: "2024-01",
        endDate: "2024-03",
        domain: "VLSI",
        projectTitle: "Logic Synthesizer",
        githubUrl: "https://github.com/nadia/vlsi-cad",
        details: "BDD-based logic synthesis",
      },
    ]);
    expect(result.fields.personalProjects).toEqual([
      {
        projectTitle: "RISC-V Core",
        githubUrl: "https://github.com/nadia/riscv",
        domain: "Computer Architecture",
        details: "5-stage pipelined RV32I processor",
      },
    ]);
    // Fields with no CV source remain untouched by design
    expect(result.fields.accountType).toBeUndefined();
    expect(result.fields.agreeToTerms).toBeUndefined();
  });

  it("handles a minimal CV missing all new sections without throwing", () => {
    const result = cvToRegistrationAutofill({});
    expect(result.fields).toEqual({});
    expect(result.reviewNotes).toEqual([]);
  });

  it("flags ambiguous or partial dates for review instead of guessing", () => {
    const result = cvToRegistrationAutofill({
      courses: [
        {
          course_name: "Embedded Systems",
          platform: "Udemy",
          start_date: "2024",
          end_date: "2024-2025",
        },
      ],
      ambiguities: [
        {
          field: "internships.0.supervisorName",
          reason: "Two supervisors listed without clear attribution.",
        },
      ],
    });

    expect(result.fields.courses).toEqual([
      expect.objectContaining({
        courseName: "Embedded Systems",
        startDate: "",
        endDate: "",
      }),
    ]);
    expect(result.reviewNotes).toHaveLength(3);
    expect(result.reviewNotes.map((n) => n.field)).toEqual([
      "internships.0.supervisorName",
      "courses.0.startDate",
      "courses.0.endDate",
    ]);
  });

  it("maps ongoing course end dates ('Present', 'Ongoing', null) to empty string without review warnings", () => {
    const result = cvToRegistrationAutofill({
      courses: [
        {
          course_name: "Digital IC Design",
          platform: "Coursera",
          start_date: "2025-01",
          end_date: "Present",
        },
        {
          course_name: "UVM Verification",
          platform: "Udemy",
          start_date: "2025-02",
          end_date: "Ongoing",
        },
        {
          course_name: "Completed Course",
          platform: "edX",
          start_date: "2024-01",
          end_date: "2024-06",
        },
      ],
    });

    expect(result.reviewNotes).toEqual([]);
    expect(result.fields.courses).toEqual([
      expect.objectContaining({
        courseName: "Digital IC Design",
        startDate: "2025-01",
        endDate: "",
      }),
      expect.objectContaining({
        courseName: "UVM Verification",
        startDate: "2025-02",
        endDate: "",
      }),
      expect.objectContaining({
        courseName: "Completed Course",
        startDate: "2024-01",
        endDate: "2024-06",
      }),
    ]);
  });

  it("keeps cvToProfileSuggestions backward compatible for ProfileForm", () => {
    const suggestions = cvToProfileSuggestions({
      personal_information: { full_name: "Omar Adel" },
      education: [{ institution: "Ain Shams University", graduation_year: 2024 }],
      skills: [{ name: "C++" }],
    });
    expect(suggestions).toEqual([
      { field: "firstName", value: "Omar" },
      { field: "lastName", value: "Adel" },
      { field: "university", value: "Ain Shams University" },
      { field: "graduationYear", value: "2024" },
      { field: "skillsText", value: "C++" },
    ]);
  });
});
