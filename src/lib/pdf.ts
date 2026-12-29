import { jsPDF } from 'jspdf';
import { getTemplateById } from '../data/templates';
import type { DocumentRecord, DocumentType, FontChoice, PhotoShape, SpacingChoice } from '../types/cvforge';

export function buildPdfFileName(fullName: string, type: DocumentType): string {
  const cleaned = (fullName || 'Applicant')
    .trim()
    .replace(/[^a-zA-Z0-9\s_-]/g, '')
    .replace(/\s+/g, '');
  const safeBase = cleaned || 'Applicant';
  if (type === 'portfolio') return `${safeBase}_Portfolio`;
  if (type === 'cover_letter') return `${safeBase}_CoverLetter`;
  return `${safeBase}_CV`;
}

export function safeHref(url?: string): string | undefined {
  if (!url || !url.trim()) return undefined;
  const trimmed = url.trim();
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return trimmed;
  if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(trimmed)) return `https://${trimmed}`;
  return undefined;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return [30, 42, 90];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function pdfFontFamily(font: FontChoice): 'helvetica' | 'times' | 'courier' {
  if (font === 'lora') return 'times';
  if (font === 'mono') return 'courier';
  return 'helvetica';
}

function toBullets(text: string): string[] {
  return (text || '')
    .split('\n')
    .map((line) => line.replace(/^[-•*]\s*/, '').trim())
    .filter(Boolean);
}

function sanitizePdfText(text: string): string {
  // Replace typographic characters unsupported by standard PDF core fonts
  return (text || '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2022/g, '-')
    .replace(/\u00B7/g, ' | ')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, '');
}

async function loadImageAsPdfDataUrl(
  src: string,
  shape: PhotoShape = '3x4',
  bgHex?: string,
): Promise<{ dataUrl: string; format: 'JPEG' | 'PNG'; aspect: number } | null> {
  if (!src) return null;
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('image load failed'));
      img.src = src;
    });
    const outW = 300;
    const outH = shape === '3x4' ? 400 : 300;
    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // Center-top cover crop (ideal for pas foto so head is never cut off)
    const targetRatio = outW / outH;
    const srcRatio = img.width / img.height;
    let sx = 0;
    let sy = 0;
    let sw = img.width;
    let sh = img.height;
    if (srcRatio > targetRatio) {
      sw = img.height * targetRatio;
      sx = (img.width - sw) / 2;
    } else {
      sh = img.width / targetRatio;
      sy = Math.min((img.height - sh) * 0.25, img.height - sh);
    }

    const validBg = bgHex && /^#[0-9a-fA-F]{6}$/.test(bgHex) ? bgHex : '#ffffff';

    if (shape === 'circle') {
      ctx.clearRect(0, 0, outW, outH);
      ctx.save();
      ctx.beginPath();
      ctx.arc(outW / 2, outH / 2, outW / 2, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.fillStyle = validBg;
      ctx.fillRect(0, 0, outW, outH);
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
      ctx.restore();
      return {
        dataUrl: canvas.toDataURL('image/png'),
        format: 'PNG',
        aspect: 1,
      };
    }

    ctx.fillStyle = validBg;
    ctx.fillRect(0, 0, outW, outH);
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);

    return {
      dataUrl: canvas.toDataURL('image/jpeg', 0.9),
      format: 'JPEG',
      aspect: outW / outH,
    };
  } catch {
    return null;
  }
}

const SPACING_SCALE: Record<SpacingChoice, { lineGap: number; sectionGap: number; margin: number }> = {
  compact: { lineGap: 4.3, sectionGap: 5, margin: 14 },
  balanced: { lineGap: 4.9, sectionGap: 7, margin: 16 },
  relaxed: { lineGap: 5.5, sectionGap: 9, margin: 18 },
};

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, 1500);
}

export async function exportDocumentToPdf(doc: DocumentRecord): Promise<string> {
  const template = getTemplateById(doc.templateId);
  const accentRgb = hexToRgb(doc.themeColor || template.defaultColor);
  const font = pdfFontFamily(doc.fontFamily || template.defaultFont);
  const space = SPACING_SCALE[doc.spacing || 'balanced'];
  const isId = doc.language === 'id';

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageW = pdf.internal.pageSize.getWidth(); // 210
  const pageH = pdf.internal.pageSize.getHeight(); // 297
  const marginX = space.margin;
  const contentW = pageW - marginX * 2;
  const bottomLimit = pageH - 16;

  let y = space.margin;

  const ensureSpace = (needed: number) => {
    if (y + needed > bottomLimit) {
      pdf.addPage();
      y = space.margin;
    }
  };

  const writeWrapped = (
    raw: string,
    opts: {
      x?: number;
      maxW?: number;
      size?: number;
      style?: 'normal' | 'bold' | 'italic';
      color?: [number, number, number];
      lineH?: number;
    } = {},
  ) => {
    const text = sanitizePdfText(raw).trim();
    if (!text) return;
    const x = opts.x ?? marginX;
    const maxW = opts.maxW ?? contentW;
    const size = opts.size ?? 9.5;
    const lineH = opts.lineH ?? space.lineGap;
    pdf.setFont(font, opts.style ?? 'normal');
    pdf.setFontSize(size);
    const [r, g, b] = opts.color ?? [51, 65, 85];
    pdf.setTextColor(r, g, b);
    const lines = pdf.splitTextToSize(text, maxW) as string[];
    for (const line of lines) {
      ensureSpace(lineH + 1);
      pdf.text(line, x, y);
      y += lineH;
    }
  };

  const writeSectionHeading = (title: string) => {
    ensureSpace(12);
    y += 1.5;
    pdf.setFont(font, 'bold');
    pdf.setFontSize(9.5);
    const isAts = template.layout === 'ats';
    const isMin = template.layout === 'minimal';
    if (isAts) pdf.setTextColor(15, 23, 42);
    else if (isMin) pdf.setTextColor(100, 116, 139);
    else pdf.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2]);

    pdf.text(sanitizePdfText(title.toUpperCase()), marginX, y);
    y += 2;
    if (isAts) {
      pdf.setDrawColor(15, 23, 42);
      pdf.setLineWidth(0.4);
      pdf.line(marginX, y, pageW - marginX, y);
    } else if (!isMin) {
      pdf.setDrawColor(accentRgb[0], accentRgb[1], accentRgb[2]);
      pdf.setLineWidth(0.25);
      pdf.line(marginX, y, pageW - marginX, y);
    } else {
      pdf.setDrawColor(226, 232, 240);
      pdf.setLineWidth(0.25);
      pdf.line(marginX, y, pageW - marginX, y);
    }
    y += 5;
  };

  const { profile } = doc.content;
  const { personal } = profile;

  const contactParts = [
    personal.email,
    personal.phone,
    personal.location,
    personal.linkedinUrl ? personal.linkedinUrl.replace(/^https?:\/\//, '') : '',
    personal.websiteUrl ? personal.websiteUrl.replace(/^https?:\/\//, '') : '',
  ]
    .filter(Boolean)
    .map(sanitizePdfText);

  const photoShape: PhotoShape = personal.photoShape || '3x4';
  const photoData =
    personal.profilePhoto && personal.showPhoto !== false && template.layout !== 'ats'
      ? await loadImageAsPdfDataUrl(personal.profilePhoto, photoShape, personal.photoBg)
      : null;

  // -------------------------------------------------------------------------
  // 1. COVER LETTER PDF
  // -------------------------------------------------------------------------
  if (doc.type === 'cover_letter') {
    const cl = doc.content.coverLetter;
    const applicant = sanitizePdfText(cl?.applicantName || personal.fullName || 'Applicant');

    pdf.setFont(font, 'bold');
    pdf.setFontSize(19);
    pdf.setTextColor(
      template.layout === 'minimal' ? 15 : accentRgb[0],
      template.layout === 'minimal' ? 23 : accentRgb[1],
      template.layout === 'minimal' ? 42 : accentRgb[2],
    );
    pdf.text(applicant, marginX, y + 4);
    y += 10;

    if (personal.professionalTitle) {
      writeWrapped(personal.professionalTitle, { size: 10.5, color: [71, 85, 105], lineH: 5 });
    }
    if (contactParts.length > 0) {
      writeWrapped(contactParts.join('  |  '), { size: 8.5, color: [100, 116, 139], lineH: 4.5 });
    }
    y += 2;
    pdf.setDrawColor(
      template.layout === 'executive' ? accentRgb[0] : 226,
      template.layout === 'executive' ? accentRgb[1] : 232,
      template.layout === 'executive' ? accentRgb[2] : 240,
    );
    pdf.setLineWidth(template.layout === 'executive' ? 0.6 : 0.3);
    pdf.line(marginX, y, pageW - marginX, y);
    y += 10;

    writeWrapped(cl?.date || new Date().toLocaleDateString(), { size: 9.5, color: [100, 116, 139] });
    y += 4;
    writeWrapped(cl?.hiringManager || (isId ? 'Tim Rekrutmen' : 'Hiring Team'), {
      size: 10,
      style: 'bold',
      color: [15, 23, 42],
    });
    if (cl?.targetCompany) {
      writeWrapped(cl.targetCompany, { size: 10, color: [51, 65, 85] });
    }
    if (cl?.jobPosition) {
      y += 2;
      writeWrapped(
        isId ? `Perihal: Lamaran ${cl.jobPosition}` : `Re: Application for ${cl.jobPosition}`,
        { size: 10, style: 'bold', color: accentRgb },
      );
    }

    y += 6;
    const salutation = cl?.hiringManager?.trim()
      ? isId
        ? `Kepada Yth. ${cl.hiringManager},`
        : `Dear ${cl.hiringManager},`
      : isId
      ? 'Kepada Yth. Tim Rekrutmen,'
      : 'Dear Hiring Manager,';
    writeWrapped(salutation, { size: 10.5, style: 'bold', color: [15, 23, 42] });
    y += 3;

    const paragraphs = [
      cl?.openingParagraph,
      cl?.experienceParagraph,
      cl?.alignmentParagraph,
      cl?.closingParagraph,
    ].filter((p): p is string => Boolean(p && p.trim()));

    for (const para of paragraphs) {
      writeWrapped(para, { size: 10.2, color: [30, 41, 59], lineH: 5.5 });
      y += 4;
    }

    ensureSpace(26);
    y += 6;
    writeWrapped(isId ? 'Hormat saya,' : 'Sincerely,', { size: 10, color: [51, 65, 85] });
    y += 10;
    writeWrapped(applicant, { size: 11, style: 'bold', color: [15, 23, 42] });
    if (personal.email) {
      writeWrapped(personal.email, { size: 9, color: [100, 116, 139] });
    }
  }
  // -------------------------------------------------------------------------
  // 2. PORTFOLIO PDF
  // -------------------------------------------------------------------------
  else if (doc.type === 'portfolio') {
    const pf = doc.content.portfolio;
    const hidden = new Set(doc.hiddenSections || []);
    const isDarkHero = template.layout === 'sidebar';

    if (!hidden.has('hero')) {
      const heroH = 48;
      if (isDarkHero) {
        pdf.setFillColor(15, 23, 42);
      } else {
        pdf.setFillColor(accentRgb[0], accentRgb[1], accentRgb[2]);
      }
      pdf.rect(0, 0, pageW, heroH, 'F');

      const pfPhotoW = photoShape === '3x4' ? 22.5 : 26;
      const pfPhotoH = photoShape === '3x4' ? 30 : 26;
      const textMaxW = photoData ? contentW - (pfPhotoW + 8) : contentW;
      pdf.setFont(font, 'normal');
      pdf.setFontSize(8.5);
      pdf.setTextColor(226, 232, 240);
      pdf.text(
        sanitizePdfText(
          [personal.fullName || 'Your Name', personal.professionalTitle, pf?.availability].filter(Boolean).join('  |  '),
        ),
        marginX,
        14,
      );

      pdf.setFont(font, 'bold');
      pdf.setFontSize(17);
      pdf.setTextColor(255, 255, 255);
      const headLines = pdf.splitTextToSize(
        sanitizePdfText(pf?.headline || personal.professionalTitle || 'Portfolio'),
        textMaxW,
      ) as string[];
      pdf.text(headLines.slice(0, 2), marginX, 23);

      pdf.setFont(font, 'normal');
      pdf.setFontSize(9.5);
      pdf.setTextColor(226, 232, 240);
      const subLines = pdf.splitTextToSize(sanitizePdfText(pf?.subheadline || ''), textMaxW) as string[];
      pdf.text(subLines.slice(0, 2), marginX, 36);

      if (photoData) {
        pdf.addImage(photoData.dataUrl, photoData.format, pageW - marginX - pfPhotoW, (heroH - pfPhotoH) / 2, pfPhotoW, pfPhotoH);
      }
      y = heroH + 10;
    }

    if (!hidden.has('about') && (pf?.aboutMe || personal.summary)) {
      writeSectionHeading(isId ? 'Tentang Saya' : 'About Me');
      writeWrapped(pf?.aboutMe || personal.summary, { size: 9.8, color: [51, 65, 85] });
      y += space.sectionGap;
    }

    const allSkills = [...profile.skills.technical, ...profile.skills.soft];
    if (!hidden.has('skills') && allSkills.length > 0) {
      writeSectionHeading(isId ? 'Keahlian' : 'Core Skills');
      writeWrapped(allSkills.join('  /  '), { size: 9.5, color: [30, 41, 59] });
      y += space.sectionGap;
    }

    if (!hidden.has('projects') && profile.projects.some((p) => p.name)) {
      writeSectionHeading(isId ? 'Proyek Pilihan' : 'Featured Projects');
      for (const proj of profile.projects.filter((p) => p.name)) {
        ensureSpace(22);
        pdf.setDrawColor(226, 232, 240);
        pdf.setFillColor(248, 250, 252);
        const startY = y;
        const descLines = pdf.splitTextToSize(sanitizePdfText(proj.description || ''), contentW - 8) as string[];
        const cardH = 12 + descLines.length * 4.4 + (proj.technologies ? 5 : 0);
        ensureSpace(cardH + 3);
        pdf.roundedRect(marginX, startY - 3, contentW, cardH, 2, 2, 'FD');

        pdf.setFont(font, 'bold');
        pdf.setFontSize(10.5);
        pdf.setTextColor(15, 23, 42);
        pdf.text(sanitizePdfText(`${proj.name}${proj.role ? ` - ${proj.role}` : ''}`), marginX + 4, startY + 2);

        const link = safeHref(proj.url);
        if (link) {
          pdf.setFont(font, 'normal');
          pdf.setFontSize(8.5);
          pdf.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2]);
          const linkLabel = isId ? 'Buka tautan' : 'Open link';
          const linkW = pdf.getTextWidth(linkLabel);
          pdf.textWithLink(linkLabel, pageW - marginX - 4 - linkW, startY + 2, { url: link });
        }

        y = startY + 7;
        writeWrapped(proj.description, { x: marginX + 4, maxW: contentW - 8, size: 9, color: [71, 85, 105], lineH: 4.3 });
        if (proj.technologies) {
          writeWrapped(proj.technologies, { x: marginX + 4, maxW: contentW - 8, size: 8, style: 'italic', color: [100, 116, 139], lineH: 4 });
        }
        y = startY + cardH + 2;
      }
      y += space.sectionGap;
    }

    if (!hidden.has('experience') && profile.experience.some((e) => e.company || e.jobTitle)) {
      writeSectionHeading(isId ? 'Pengalaman' : 'Experience');
      for (const exp of profile.experience.filter((e) => e.company || e.jobTitle)) {
        ensureSpace(11);
        pdf.setFont(font, 'bold');
        pdf.setFontSize(10);
        pdf.setTextColor(15, 23, 42);
        pdf.text(sanitizePdfText(`${exp.jobTitle || 'Role'} - ${exp.company || ''}`), marginX, y);
        const dateLabel = sanitizePdfText(`${exp.startDate} - ${exp.isCurrent ? (isId ? 'Sekarang' : 'Present') : exp.endDate}`);
        pdf.setFont(font, 'normal');
        pdf.setFontSize(8.5);
        pdf.setTextColor(100, 116, 139);
        pdf.text(dateLabel, pageW - marginX, y, { align: 'right' });
        y += 5.5;
      }
      y += space.sectionGap;
    }

    if (!hidden.has('education') && profile.education.some((e) => e.institution || e.degree)) {
      writeSectionHeading(isId ? 'Pendidikan' : 'Education');
      for (const edu of profile.education.filter((e) => e.institution || e.degree)) {
        ensureSpace(9);
        writeWrapped(
          `${edu.degree}${edu.fieldOfStudy ? `, ${edu.fieldOfStudy}` : ''} - ${edu.institution} (${edu.endDate})`,
          { size: 9.5, color: [51, 65, 85] },
        );
      }
      y += space.sectionGap;
    }

    if (!hidden.has('contact') && contactParts.length > 0) {
      writeSectionHeading(isId ? 'Kontak' : 'Contact');
      writeWrapped(contactParts.join('  |  '), { size: 9, color: [71, 85, 105] });
    }
  }
  // -------------------------------------------------------------------------
  // 3. CV / RESUME PDF (All 7 template styles)
  // -------------------------------------------------------------------------
  else {
    const isBanner = template.layout === 'sidebar' || template.layout === 'creative';
    const isExecutive = template.layout === 'executive';
    const isAts = template.layout === 'ats';
    const hidden = new Set(doc.hiddenSections || []);
    const order =
      doc.sectionOrder.length > 0
        ? doc.sectionOrder
        : ['summary', 'experience', 'education', 'skills', 'projects', 'additional'];

    if (isBanner) {
      const cvPhotoW = photoShape === '3x4' ? 21 : 24;
      const cvPhotoH = photoShape === '3x4' ? 28 : 24;
      const bannerH = 40;
      pdf.setFillColor(accentRgb[0], accentRgb[1], accentRgb[2]);
      pdf.rect(0, 0, pageW, bannerH, 'F');
      const maxHeaderW = photoData ? contentW - (cvPhotoW + 8) : contentW;

      pdf.setFont(font, 'bold');
      pdf.setFontSize(20);
      pdf.setTextColor(255, 255, 255);
      pdf.text(sanitizePdfText(personal.fullName || 'Your Name'), marginX, 15, { maxWidth: maxHeaderW });

      pdf.setFont(font, 'normal');
      pdf.setFontSize(10.5);
      pdf.setTextColor(226, 232, 240);
      pdf.text(sanitizePdfText(personal.professionalTitle || ''), marginX, 22, { maxWidth: maxHeaderW });

      if (contactParts.length > 0) {
        pdf.setFontSize(8.2);
        pdf.setTextColor(226, 232, 240);
        const cLines = pdf.splitTextToSize(contactParts.join('  |  '), maxHeaderW) as string[];
        pdf.text(cLines.slice(0, 2), marginX, 29);
      }

      if (photoData) {
        pdf.addImage(photoData.dataUrl, photoData.format, pageW - marginX - cvPhotoW, (bannerH - cvPhotoH) / 2, cvPhotoW, cvPhotoH);
      }
      y = bannerH + 9;
    } else {
      const cvPhotoW = photoShape === '3x4' ? 20 : 22;
      const cvPhotoH = photoShape === '3x4' ? 26.7 : 22;
      if (isExecutive && photoData) {
        pdf.addImage(photoData.dataUrl, photoData.format, (pageW - cvPhotoW) / 2, y, cvPhotoW, cvPhotoH);
        y += cvPhotoH + 4;
      }
      const textMaxW = photoData && !isExecutive ? contentW - (cvPhotoW + 6) : contentW;
      const align = isExecutive ? 'center' : 'left';
      const anchorX = isExecutive ? pageW / 2 : marginX;

      pdf.setFont(font, 'bold');
      pdf.setFontSize(21);
      pdf.setTextColor(15, 23, 42);
      pdf.text(sanitizePdfText(personal.fullName || 'Your Name'), anchorX, y + 5, {
        align,
        maxWidth: textMaxW,
      });
      y += 11;

      if (personal.professionalTitle) {
        pdf.setFont(font, 'normal');
        pdf.setFontSize(11);
        if (isAts) pdf.setTextColor(51, 65, 85);
        else pdf.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2]);
        pdf.text(sanitizePdfText(personal.professionalTitle), anchorX, y, { align, maxWidth: textMaxW });
        y += 5.5;
      }

      if (contactParts.length > 0) {
        pdf.setFont(font, 'normal');
        pdf.setFontSize(8.5);
        pdf.setTextColor(100, 116, 139);
        const cLines = pdf.splitTextToSize(contactParts.join('  |  '), textMaxW) as string[];
        for (const cl of cLines) {
          pdf.text(cl, anchorX, y, { align });
          y += 4;
        }
      }

      if (photoData && !isExecutive) {
        pdf.addImage(photoData.dataUrl, photoData.format, pageW - marginX - cvPhotoW, space.margin, cvPhotoW, cvPhotoH);
        if (y < space.margin + cvPhotoH + 2) y = space.margin + cvPhotoH + 2;
      }

      y += 2;
      pdf.setDrawColor(
        isAts ? 15 : isExecutive ? accentRgb[0] : 226,
        isAts ? 23 : isExecutive ? accentRgb[1] : 232,
        isAts ? 42 : isExecutive ? accentRgb[2] : 240,
      );
      pdf.setLineWidth(isExecutive ? 0.6 : 0.35);
      pdf.line(marginX, y, pageW - marginX, y);
      y += 6;
    }

    const labels = isId
      ? {
          summary: 'Ringkasan Profesional',
          experience: 'Pengalaman Kerja',
          education: 'Pendidikan',
          skills: 'Keahlian & Sertifikasi',
          projects: 'Proyek',
          additional: 'Informasi Tambahan',
          present: 'Sekarang',
        }
      : {
          summary: 'Professional Summary',
          experience: 'Work Experience',
          education: 'Education',
          skills: 'Skills & Certifications',
          projects: 'Projects',
          additional: 'Additional Information',
          present: 'Present',
        };

    for (const key of order) {
      if (hidden.has(key)) continue;

      if (key === 'summary' && personal.summary?.trim()) {
        writeSectionHeading(labels.summary);
        writeWrapped(personal.summary, { size: 9.5, color: [51, 65, 85] });
        y += space.sectionGap - 2;
      }

      if (key === 'experience' && profile.experience.some((e) => e.company || e.jobTitle)) {
        writeSectionHeading(labels.experience);
        for (const exp of profile.experience.filter((e) => e.company || e.jobTitle)) {
          ensureSpace(16);
          pdf.setFont(font, 'bold');
          pdf.setFontSize(10.2);
          pdf.setTextColor(15, 23, 42);
          pdf.text(sanitizePdfText(exp.jobTitle || 'Role'), marginX, y);

          const dateRange = sanitizePdfText(`${exp.startDate} - ${exp.isCurrent ? labels.present : exp.endDate}`);
          pdf.setFont(font, 'normal');
          pdf.setFontSize(8.5);
          pdf.setTextColor(100, 116, 139);
          pdf.text(dateRange, pageW - marginX, y, { align: 'right' });
          y += 4.5;

          pdf.setFont(font, 'bold');
          pdf.setFontSize(9.2);
          if (isAts) pdf.setTextColor(71, 85, 105);
          else pdf.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2]);
          pdf.text(
            sanitizePdfText([exp.company, exp.employmentType].filter(Boolean).join(' | ')),
            marginX,
            y,
          );
          y += 5;

          const bullets = [...toBullets(exp.responsibilities), ...toBullets(exp.achievements)];
          for (const bullet of bullets) {
            ensureSpace(5.5);
            pdf.setFont(font, 'normal');
            pdf.setFontSize(9);
            pdf.setTextColor(51, 65, 85);
            const wrapped = pdf.splitTextToSize(sanitizePdfText(bullet), contentW - 5) as string[];
            pdf.text('-', marginX + 1, y);
            for (const line of wrapped) {
              ensureSpace(4.8);
              pdf.text(line, marginX + 5, y);
              y += space.lineGap - 0.3;
            }
          }
          y += 3;
        }
        y += space.sectionGap - 3;
      }

      if (key === 'education' && profile.education.some((e) => e.institution || e.degree)) {
        writeSectionHeading(labels.education);
        for (const edu of profile.education.filter((e) => e.institution || e.degree)) {
          ensureSpace(12);
          pdf.setFont(font, 'bold');
          pdf.setFontSize(9.8);
          pdf.setTextColor(15, 23, 42);
          pdf.text(
            sanitizePdfText(`${edu.degree}${edu.fieldOfStudy ? `, ${edu.fieldOfStudy}` : ''}`),
            marginX,
            y,
          );
          pdf.setFont(font, 'normal');
          pdf.setFontSize(8.5);
          pdf.setTextColor(100, 116, 139);
          pdf.text(sanitizePdfText([edu.startDate, edu.endDate].filter(Boolean).join(' - ')), pageW - marginX, y, {
            align: 'right',
          });
          y += 4.5;
          writeWrapped(edu.institution, { size: 9, color: [71, 85, 105], lineH: 4.3 });
          if (edu.gpa || edu.description) {
            writeWrapped(
              [edu.gpa ? `GPA: ${edu.gpa}` : '', edu.description].filter(Boolean).join(' | '),
              { size: 8.8, color: [100, 116, 139], lineH: 4.2 },
            );
          }
          y += 2;
        }
        y += space.sectionGap - 3;
      }

      if (
        key === 'skills' &&
        (profile.skills.technical.length ||
          profile.skills.soft.length ||
          profile.skills.languages.length ||
          profile.skills.certifications.length)
      ) {
        writeSectionHeading(labels.skills);
        const groups: Array<[string, string[]]> = [
          [isId ? 'Teknis' : 'Technical', profile.skills.technical],
          [isId ? 'Non-Teknis' : 'Soft Skills', profile.skills.soft],
          [isId ? 'Bahasa' : 'Languages', profile.skills.languages],
          [isId ? 'Sertifikasi' : 'Certifications', profile.skills.certifications],
        ];
        for (const [label, list] of groups) {
          if (list.length === 0) continue;
          writeWrapped(`${label}: ${list.join(', ')}`, { size: 9.2, color: [51, 65, 85], lineH: 4.6 });
          y += 0.8;
        }
        y += space.sectionGap - 2;
      }

      if (key === 'projects' && profile.projects.some((p) => p.name)) {
        writeSectionHeading(labels.projects);
        for (const proj of profile.projects.filter((p) => p.name)) {
          ensureSpace(12);
          pdf.setFont(font, 'bold');
          pdf.setFontSize(9.8);
          pdf.setTextColor(15, 23, 42);
          pdf.text(sanitizePdfText(`${proj.name}${proj.role ? ` - ${proj.role}` : ''}`), marginX, y);
          const link = safeHref(proj.url);
          if (link) {
            pdf.setFont(font, 'normal');
            pdf.setFontSize(8.2);
            pdf.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2]);
            const linkLabel = 'Link';
            const linkW = pdf.getTextWidth(linkLabel);
            pdf.textWithLink(linkLabel, pageW - marginX - linkW, y, { url: link });
          }
          y += 4.5;
          if (proj.description) {
            writeWrapped(proj.description, { size: 9, color: [51, 65, 85], lineH: 4.3 });
          }
          if (proj.technologies) {
            writeWrapped(proj.technologies, { size: 8.2, style: 'italic', color: [100, 116, 139], lineH: 4 });
          }
          y += 2;
        }
        y += space.sectionGap - 3;
      }

      if (
        key === 'additional' &&
        (profile.additional.awards ||
          profile.additional.volunteer ||
          profile.additional.publications ||
          profile.additional.interests ||
          profile.additional.references)
      ) {
        writeSectionHeading(labels.additional);
        const extras: Array<[string, string]> = [
          [isId ? 'Penghargaan' : 'Awards', profile.additional.awards],
          [isId ? 'Relawan' : 'Volunteer', profile.additional.volunteer],
          [isId ? 'Publikasi' : 'Publications', profile.additional.publications],
          [isId ? 'Minat' : 'Interests', profile.additional.interests],
          [isId ? 'Referensi' : 'References', profile.additional.references],
        ];
        for (const [label, val] of extras) {
          if (!val?.trim()) continue;
          writeWrapped(`${label}: ${val}`, { size: 9, color: [51, 65, 85], lineH: 4.4 });
        }
      }
    }
  }

  // Page numbers when multi-page
  const totalPages = pdf.getNumberOfPages();
  if (totalPages > 1) {
    for (let i = 1; i <= totalPages; i++) {
      pdf.setPage(i);
      pdf.setFont(font, 'normal');
      pdf.setFontSize(8);
      pdf.setTextColor(148, 163, 184);
      pdf.text(`${i} / ${totalPages}`, pageW - marginX, pageH - 8, { align: 'right' });
    }
  }

  const fileName = `${buildPdfFileName(personal.fullName || doc.name, doc.type)}.pdf`;
  try {
    const blob = pdf.output('blob');
    downloadBlob(blob, fileName);
  } catch {
    pdf.save(fileName);
  }
  return fileName;
}
