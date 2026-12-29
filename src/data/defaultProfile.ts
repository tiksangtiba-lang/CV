import type { CoverLetterData, DocumentRecord, PortfolioData, UserProfile } from '../types/cvforge.ts';
import { DEFAULT_SECTION_ORDER } from './templates.ts';

export const EMPTY_PROFILE: UserProfile = {
  personal: {
    fullName: '',
    professionalTitle: '',
    email: '',
    phone: '',
    location: '',
    linkedinUrl: '',
    websiteUrl: '',
    profilePhoto: '',
    summary: '',
  },
  education: [
    {
      id: 'edu-1',
      institution: '',
      degree: '',
      fieldOfStudy: '',
      startDate: '',
      endDate: '',
      gpa: '',
      description: '',
    },
  ],
  experience: [
    {
      id: 'exp-1',
      company: '',
      jobTitle: '',
      employmentType: 'Full-time',
      startDate: '',
      endDate: '',
      isCurrent: false,
      responsibilities: '',
      achievements: '',
    },
  ],
  skills: {
    technical: [],
    soft: [],
    languages: [],
    certifications: [],
  },
  projects: [
    {
      id: 'proj-1',
      name: '',
      role: '',
      description: '',
      technologies: '',
      url: '',
    },
  ],
  additional: {
    awards: '',
    volunteer: '',
    publications: '',
    interests: '',
    references: '',
  },
};

export const DEMO_SAMPLE_PROFILE: UserProfile = {
  personal: {
    fullName: 'Nadia Pratama',
    professionalTitle: 'Senior Product Manager',
    email: 'nadia.pratama@example.com',
    phone: '+62 812 0000 0194',
    location: 'Jakarta, Indonesia',
    linkedinUrl: 'https://linkedin.com/in/nadiapratama-demo',
    websiteUrl: 'https://nadiapratama.example.com',
    profilePhoto: '/src/assets/images/avatar_demo_profile_1798552938529.jpg',
    summary:
      'Product Manager with experience guiding B2B SaaS and fintech workflows from discovery to launch. Focused on clear cross-functional execution, customer research, and measurable product adoption across Southeast Asian markets.',
  },
  education: [
    {
      id: 'edu-demo-1',
      institution: 'Institut Teknologi Bandung',
      degree: 'Bachelor of Engineering',
      fieldOfStudy: 'Informatics',
      startDate: '2015',
      endDate: '2019',
      gpa: '3.78 / 4.00',
      description: 'Coursework in human-computer interaction, software engineering, and distributed systems.',
    },
  ],
  experience: [
    {
      id: 'exp-demo-1',
      company: 'KaryaFlow Technologies',
      jobTitle: 'Senior Product Manager',
      employmentType: 'Full-time',
      startDate: 'Jan 2022',
      endDate: '',
      isCurrent: true,
      responsibilities:
        'Led roadmap prioritization for merchant onboarding and billing modules.\nPartnered with engineering, design, and customer operations on quarterly releases.\nFacilitated weekly discovery interviews with SMB and mid-market users.',
      achievements:
        'Streamlined multi-step onboarding flow based on support ticket analysis.\nStandardized release readiness documentation across three product squads.',
    },
    {
      id: 'exp-demo-2',
      company: 'Arus Digital',
      jobTitle: 'Product Analyst',
      employmentType: 'Full-time',
      startDate: 'Jul 2019',
      endDate: 'Dec 2021',
      isCurrent: false,
      responsibilities:
        'Maintained funnel dashboards and cohort retention reports for mobile banking.\nScoped experiment hypotheses and reviewed usability testing sessions.',
      achievements:
        'Built self-serve reporting templates adopted by regional marketing teams.',
    },
  ],
  skills: {
    technical: ['Product Strategy', 'SQL', 'Figma', 'User Research', 'PRD Writing', 'Analytics', 'Jira', 'API Scoping'],
    soft: ['Cross-functional Leadership', 'Stakeholder Alignment', 'Structured Communication', 'Mentoring'],
    languages: ['Indonesian (Native)', 'English (Fluent)'],
    certifications: ['Certified Scrum Product Owner (CSPO)'],
  },
  projects: [
    {
      id: 'proj-demo-1',
      name: 'Merchant Billing Workspace',
      role: 'Lead Product Manager',
      description:
        'Redesigned invoice creation, payment tracking, and reconciliation views for growing retail businesses.',
      technologies: 'Figma, SQL, REST APIs, React',
      url: 'https://nadiapratama.example.com/billing-workspace',
      imageUrl: '/src/assets/images/portfolio_preview_dev_1798552938174.jpg',
    },
    {
      id: 'proj-demo-2',
      name: 'Design System Documentation Kit',
      role: 'Product Owner',
      description:
        'Partnered with brand and UI designers to publish reusable component guidelines and editorial layout templates.',
      technologies: 'Design Tokens, Documentation, Accessibility QA',
      url: 'https://nadiapratama.example.com/design-system',
      imageUrl: '/src/assets/images/portfolio_preview_design_1798552938506.jpg',
    },
  ],
  additional: {
    awards: 'Internal Product Craft Recognition, KaryaFlow (2023)',
    volunteer: 'Guest Mentor, Women in Tech Jakarta Portfolio Clinic',
    publications: '',
    interests: 'Editorial typography, product writing, urban cycling',
    references: 'Available upon request',
  },
};

export const DEMO_COVER_LETTER: CoverLetterData = {
  applicantName: 'Nadia Pratama',
  targetCompany: 'Nusantara Cloud Systems',
  jobPosition: 'Lead Product Manager',
  hiringManager: 'Hiring Team',
  jobDescription:
    'Lead cross-functional product discovery, roadmap planning, and enterprise customer onboarding for B2B workflow software.',
  relevantExperience:
    'Led merchant onboarding and billing product squads at KaryaFlow Technologies and previously served as Product Analyst at Arus Digital.',
  keySkills: 'Product Strategy, User Research, SQL, Cross-functional Leadership, Stakeholder Alignment',
  tone: 'professional',
  language: 'en',
  date: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
  openingParagraph:
    'I am writing to express my interest in the Lead Product Manager position at Nusantara Cloud Systems. With background leading B2B workflow products from discovery through launch, I appreciate your focus on practical software built for growing regional teams.',
  experienceParagraph:
    'In my current role as Senior Product Manager at KaryaFlow Technologies, I guide roadmap prioritization for merchant onboarding and billing modules while collaborating closely with engineering, design, and customer operations. Earlier, as a Product Analyst at Arus Digital, I maintained retention reporting and partnered on usability testing to turn customer signals into clearer product decisions.',
  alignmentParagraph:
    'Your emphasis on structured discovery and reliable enterprise onboarding aligns directly with my experience streamlining multi-step onboarding workflows and standardizing release readiness across multiple squads. Combining qualitative research with SQL-backed analysis helps me keep priorities grounded in real user needs.',
  closingParagraph:
    'Thank you for considering my application. I would welcome the opportunity to discuss how my background can support Nusantara Cloud Systems and its upcoming product initiatives. I look forward to speaking with you.',
};

export const DEMO_PORTFOLIO: PortfolioData = {
  headline: 'Building clear, dependable B2B products from discovery to launch.',
  subheadline: 'Senior Product Manager based in Jakarta focusing on onboarding, billing systems, and design operations.',
  aboutMe:
    'I partner with engineers, designers, and operations teams to translate complex business workflows into calm, usable software. My work spans early problem framing, user research, roadmap alignment, and thoughtful post-launch iteration.',
  ctaLabel: 'Get in touch',
  availability: 'Open to product leadership conversations',
  accentTheme: '#1e2a5a',
};

export function createSampleDocuments(userId: string): DocumentRecord[] {
  const now = new Date().toISOString();
  const earlier = new Date(Date.now() - 86400000 * 2).toISOString();
  const oldest = new Date(Date.now() - 86400000 * 5).toISOString();

  return [
    {
      id: `doc-cv-${userId.slice(0, 6)}`,
      userId,
      name: 'Nadia Pratama — Product Manager CV',
      type: 'cv',
      templateId: 'cv-modern-professional',
      language: 'en',
      themeColor: '#1e2a5a',
      fontFamily: 'jakarta',
      spacing: 'balanced',
      sectionOrder: DEFAULT_SECTION_ORDER.cv,
      hiddenSections: [],
      content: {
        profile: DEMO_SAMPLE_PROFILE,
        targetRole: 'Senior Product Manager',
        atsKeywords: ['Product Strategy', 'Stakeholder Alignment', 'User Research', 'SQL', 'Onboarding', 'B2B SaaS'],
      },
      versions: [],
      createdAt: oldest,
      updatedAt: now,
    },
    {
      id: `doc-pf-${userId.slice(0, 6)}`,
      userId,
      name: 'Personal Product Portfolio',
      type: 'portfolio',
      templateId: 'pf-personal-branding',
      language: 'en',
      themeColor: '#4338ca',
      fontFamily: 'jakarta',
      spacing: 'relaxed',
      sectionOrder: DEFAULT_SECTION_ORDER.portfolio,
      hiddenSections: [],
      content: {
        profile: DEMO_SAMPLE_PROFILE,
        portfolio: DEMO_PORTFOLIO,
      },
      versions: [],
      createdAt: earlier,
      updatedAt: earlier,
    },
    {
      id: `doc-cl-${userId.slice(0, 6)}`,
      userId,
      name: 'Nusantara Cloud — Cover Letter',
      type: 'cover_letter',
      templateId: 'cl-modern-minimal',
      language: 'en',
      themeColor: '#1e2a5a',
      fontFamily: 'dm',
      spacing: 'balanced',
      sectionOrder: DEFAULT_SECTION_ORDER.cover_letter,
      hiddenSections: [],
      content: {
        profile: DEMO_SAMPLE_PROFILE,
        coverLetter: DEMO_COVER_LETTER,
      },
      versions: [],
      createdAt: earlier,
      updatedAt: now,
    },
  ];
}
