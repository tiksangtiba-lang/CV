export type AppLanguage = 'en' | 'id';
export type DocumentType = 'cv' | 'portfolio' | 'cover_letter';
export type CoverLetterTone = 'professional' | 'formal' | 'confident' | 'friendly' | 'concise';
export type FontChoice = 'jakarta' | 'dm' | 'lora' | 'mono';
export type SpacingChoice = 'compact' | 'balanced' | 'relaxed';

export type PhotoShape = '3x4' | 'square' | 'circle';

export interface PersonalInfo {
  fullName: string;
  professionalTitle: string;
  email: string;
  phone: string;
  location: string;
  linkedinUrl: string;
  websiteUrl: string;
  profilePhoto: string;
  photoShape?: PhotoShape;
  photoBg?: string;
  showPhoto?: boolean;
  summary: string;
}

export interface EducationEntry {
  id: string;
  institution: string;
  degree: string;
  fieldOfStudy: string;
  startDate: string;
  endDate: string;
  gpa: string;
  description: string;
}

export interface WorkExperienceEntry {
  id: string;
  company: string;
  jobTitle: string;
  employmentType: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  responsibilities: string;
  achievements: string;
}

export interface SkillGroup {
  technical: string[];
  soft: string[];
  languages: string[];
  certifications: string[];
}

export interface ProjectEntry {
  id: string;
  name: string;
  role: string;
  description: string;
  technologies: string;
  url: string;
  imageUrl?: string;
}

export interface AdditionalInfo {
  awards: string;
  volunteer: string;
  publications: string;
  interests: string;
  references: string;
}

export interface UserProfile {
  personal: PersonalInfo;
  education: EducationEntry[];
  experience: WorkExperienceEntry[];
  skills: SkillGroup;
  projects: ProjectEntry[];
  additional: AdditionalInfo;
}

export interface CoverLetterData {
  applicantName: string;
  targetCompany: string;
  jobPosition: string;
  hiringManager: string;
  jobDescription: string;
  relevantExperience: string;
  keySkills: string;
  tone: CoverLetterTone;
  language: AppLanguage;
  openingParagraph: string;
  experienceParagraph: string;
  alignmentParagraph: string;
  closingParagraph: string;
  date: string;
}

export interface PortfolioData {
  headline: string;
  subheadline: string;
  aboutMe: string;
  ctaLabel: string;
  availability: string;
  accentTheme: string;
}

export interface DocumentContent {
  profile: UserProfile;
  coverLetter?: CoverLetterData;
  portfolio?: PortfolioData;
  targetRole?: string;
  jobDescription?: string;
  atsKeywords?: string[];
  clarificationNotes?: string[];
}

export interface DocumentVersion {
  id: string;
  timestamp: string;
  label: string;
  templateId: string;
  content: DocumentContent;
}

export interface DocumentRecord {
  id: string;
  userId: string;
  name: string;
  type: DocumentType;
  templateId: string;
  language: AppLanguage;
  themeColor: string;
  fontFamily: FontChoice;
  spacing: SpacingChoice;
  sectionOrder: string[];
  hiddenSections: string[];
  content: DocumentContent;
  versions: DocumentVersion[];
  createdAt: string;
  updatedAt: string;
}

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  createdAt: string;
  isDemo?: boolean;
  storageMode: 'sheets' | 'memory';
}

export interface ActivityLog {
  id: string;
  userId: string;
  activityType: string;
  documentId: string;
  documentName?: string;
  timestamp: string;
}

export interface TemplateDefinition {
  id: string;
  name: string;
  category: DocumentType;
  description: string;
  descriptionId: string;
  defaultColor: string;
  defaultFont: FontChoice;
  layout: 'sidebar' | 'classic' | 'split' | 'minimal' | 'executive' | 'creative' | 'academic' | 'ats';
}
