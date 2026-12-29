import {
  AlignmentType,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import PptxGenJS from 'pptxgenjs';
import * as XLSX from 'xlsx';
import type {
  AcademicDocument,
  AnalyticsVideoRow,
  ScheduledPost,
  VideoProject,
} from '../types/studio';
import { formatCitation, formatDurationLabel, getTotalDuration } from './studioLogic';
import { downloadBlob, slugifyFilename } from './videoExporter';

/**
 * Exports Skripsi / Jurnal as a genuine OOXML Microsoft Word (.docx) document.
 */
export async function exportAcademicDocx(doc: AcademicDocument): Promise<string> {
  const children: Array<Paragraph | Table> = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 140 },
      children: [
        new TextRun({
          text: doc.mode === 'skripsi' ? 'DRAF SKRIPSI' : 'ARTIKEL JURNAL ILMIAH',
          bold: true,
          size: 20,
          color: 'B91C1C',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      heading: HeadingLevel.TITLE,
      spacing: { after: 200 },
      children: [new TextRun({ text: doc.title, bold: true, size: 32 })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 },
      children: [
        new TextRun({
          text: `${doc.author} · ${doc.institution} · Bidang: ${doc.field}`,
          italics: true,
          size: 22,
          color: '4B5563',
        }),
      ],
    }),
  ];

  if (doc.problemStatement.trim()) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 200, after: 100 },
        children: [new TextRun({ text: 'Rumusan Masalah', bold: true, size: 24 })],
      }),
      new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        spacing: { after: 240 },
        children: [new TextRun({ text: doc.problemStatement.trim(), size: 22 })],
      }),
    );
  }

  for (const sec of doc.sections) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 320, after: 120 },
        children: [new TextRun({ text: `${sec.code}. ${sec.title}`, bold: true, size: 26 })],
      }),
    );
    const body = sec.content.trim();
    if (!body) {
      children.push(
        new Paragraph({
          spacing: { after: 140 },
          children: [new TextRun({ text: '(Bagian ini belum diisi.)', italics: true, color: '6B7280', size: 22 })],
        }),
      );
    } else {
      for (const para of body.split(/\n{2,}/)) {
        children.push(
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            spacing: { after: 160, line: 340 },
            children: [new TextRun({ text: para.replace(/\n/g, ' '), size: 22 })],
          }),
        );
      }
    }
  }

  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 360, after: 140 },
      children: [new TextRun({ text: 'Daftar Pustaka', bold: true, size: 26 })],
    }),
  );

  doc.citations.forEach((cit, idx) => {
    children.push(
      new Paragraph({
        spacing: { after: 120 },
        indent: { left: 360, hanging: 360 },
        children: [new TextRun({ text: formatCitation(cit, doc.citationStyle, idx + 1), size: 21 })],
      }),
    );
  });

  const wordDoc = new Document({
    sections: [{ children }],
  });

  const blob = await Packer.toBlob(wordDoc);
  const filename = `${slugifyFilename(doc.title, 'karya-ilmiah')}.docx`;
  downloadBlob(blob, filename);
  return filename;
}

/**
 * Exports Video Storyboard & Script as a formatted Microsoft Word (.docx) production sheet.
 */
export async function exportVideoScriptDocx(project: VideoProject): Promise<string> {
  const totalSec = getTotalDuration(project.scenes);
  const rows: TableRow[] = [
    new TableRow({
      tableHeader: true,
      children: ['Adegan', 'Durasi', 'Narasi / Subtitle', 'Arahan Visual'].map(
        (label) =>
          new TableCell({
            width: { size: label === 'Durasi' ? 12 : 29, type: WidthType.PERCENTAGE },
            children: [
              new Paragraph({
                children: [new TextRun({ text: label, bold: true, size: 20 })],
              }),
            ],
          }),
      ),
    }),
    ...project.scenes.map(
      (scene) =>
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: scene.label, bold: true, size: 19 })] })] }),
            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: `${scene.durationSec.toFixed(1)} dtk`, size: 19 })] })] }),
            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: scene.narration, size: 19 })] })] }),
            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: scene.visualPrompt, size: 19 })] })] }),
          ],
        }),
    ),
  ];

  const wordDoc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            heading: HeadingLevel.TITLE,
            spacing: { after: 140 },
            children: [new TextRun({ text: project.title, bold: true, size: 32 })],
          }),
          new Paragraph({
            spacing: { after: 240 },
            children: [
              new TextRun({
                text: `Platform: ${project.platform} · Rasio: ${project.aspectRatio} · Durasi: ${formatDurationLabel(totalSec)} · ${project.scenes.length} Adegan`,
                size: 20,
                color: '4B5563',
              }),
            ],
          }),
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { after: 100 },
            children: [new TextRun({ text: 'Tabel Naskah & Storyboard', bold: true, size: 24 })],
          }),
          new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows }),
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 280, after: 100 },
            children: [new TextRun({ text: 'Caption Publikasi', bold: true, size: 24 })],
          }),
          new Paragraph({
            children: [new TextRun({ text: `${project.caption}\n${project.hashtags.join(' ')}`, size: 21 })],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(wordDoc);
  const filename = `${slugifyFilename(project.title, 'naskah-video')}-storyboard.docx`;
  downloadBlob(blob, filename);
  return filename;
}

/**
 * Exports a genuine Microsoft PowerPoint (.pptx) deck from the active VideoProject.
 */
export async function exportVideoPptx(project: VideoProject): Promise<string> {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';
  pptx.author = 'HM Creatife Studio';
  pptx.title = project.title;

  const cover = pptx.addSlide();
  cover.background = { color: '0E1013' };
  cover.addText('HM CREATIFE STUDIO · PRESENTASI MEDIA EDUKASI', {
    x: 0.7, y: 1.5, w: 8.6, h: 0.4,
    fontSize: 11, color: 'E5484D', bold: true, fontFace: 'Calibri',
  });
  cover.addText(project.title, {
    x: 0.7, y: 2.0, w: 8.6, h: 1.4,
    fontSize: 34, color: 'F4F5F7', bold: true, fontFace: 'Calibri',
  });
  cover.addText(
    `${project.platform}  |  Rasio ${project.aspectRatio}  |  Durasi ${formatDurationLabel(getTotalDuration(project.scenes))}  |  ${project.scenes.length} Adegan`,
    { x: 0.7, y: 3.65, w: 8.6, h: 0.5, fontSize: 14, color: '9BA1A6', fontFace: 'Calibri' },
  );

  project.scenes.forEach((scene, idx) => {
    const slide = pptx.addSlide();
    slide.background = { color: '15181C' };
    slide.addText(`ADEGAN ${idx + 1} DARI ${project.scenes.length}  ·  ${scene.durationSec.toFixed(1)} DETIK`, {
      x: 0.65, y: 0.5, w: 8.7, h: 0.35, fontSize: 10, color: 'E5484D', bold: true,
    });
    slide.addText(scene.label, {
      x: 0.65, y: 0.9, w: 8.7, h: 0.7, fontSize: 26, color: 'F4F5F7', bold: true,
    });
    slide.addText('Narasi / Subtitle', {
      x: 0.65, y: 1.85, w: 4.5, h: 0.35, fontSize: 12, color: '9BA1A6', bold: true,
    });
    slide.addText(scene.narration || '-', {
      x: 0.65, y: 2.25, w: 8.7, h: 1.5, fontSize: 18, color: 'F4F5F7', valign: 'top',
    });
    slide.addText('Arahan Visual & Kamera', {
      x: 0.65, y: 3.95, w: 8.7, h: 0.3, fontSize: 11, color: '9BA1A6', bold: true,
    });
    slide.addText(`${scene.visualPrompt}\nGerak kamera: ${scene.cameraMotion} · Transisi: ${scene.transition}`, {
      x: 0.65, y: 4.3, w: 8.7, h: 0.9, fontSize: 13, color: 'D1D5DB', valign: 'top',
    });
  });

  const closing = pptx.addSlide();
  closing.background = { color: '0E1013' };
  closing.addText('Caption & Strategi Publikasi', {
    x: 0.7, y: 1.1, w: 8.6, h: 0.6, fontSize: 28, color: 'F4F5F7', bold: true,
  });
  closing.addText(project.caption || '-', {
    x: 0.7, y: 1.95, w: 8.6, h: 1.9, fontSize: 16, color: 'E5E7EB', valign: 'top',
  });
  closing.addText(project.hashtags.join('  '), {
    x: 0.7, y: 4.1, w: 8.6, h: 0.5, fontSize: 13, color: 'E5484D',
  });

  const filename = `${slugifyFilename(project.title, 'presentasi-media')}.pptx`;
  await pptx.writeFile({ fileName: filename });
  return filename;
}

/**
 * Exports a genuine Microsoft PowerPoint (.pptx) defense / lecture deck from Skripsi / Jurnal.
 */
export async function exportAcademicPptx(doc: AcademicDocument): Promise<string> {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';
  pptx.author = doc.author || 'HM Creatife Studio';
  pptx.title = doc.title;

  const cover = pptx.addSlide();
  cover.background = { color: '0E1013' };
  cover.addText(doc.mode === 'skripsi' ? 'SIDANG & PRESENTASI SKRIPSI' : 'PRESENTASI ARTIKEL JURNAL', {
    x: 0.7, y: 1.35, w: 8.6, h: 0.35, fontSize: 11, color: 'E5484D', bold: true,
  });
  cover.addText(doc.title, {
    x: 0.7, y: 1.85, w: 8.6, h: 1.6, fontSize: 28, color: 'F4F5F7', bold: true,
  });
  cover.addText(`${doc.author} · ${doc.institution} · ${doc.field}`, {
    x: 0.7, y: 3.7, w: 8.6, h: 0.5, fontSize: 14, color: '9BA1A6',
  });

  for (const sec of doc.sections) {
    const slide = pptx.addSlide();
    slide.background = { color: '15181C' };
    slide.addText(sec.code, {
      x: 0.7, y: 0.55, w: 8.6, h: 0.35, fontSize: 11, color: 'E5484D', bold: true,
    });
    slide.addText(sec.title, {
      x: 0.7, y: 0.9, w: 8.6, h: 0.7, fontSize: 26, color: 'F4F5F7', bold: true,
    });
    const excerpt = (sec.content.trim() || sec.guidance).slice(0, 560);
    slide.addText(excerpt + (sec.content.trim().length > 560 ? '…' : ''), {
      x: 0.7, y: 1.85, w: 8.6, h: 3.0, fontSize: 15, color: 'E5E7EB', valign: 'top',
    });
  }

  const refSlide = pptx.addSlide();
  refSlide.background = { color: '0E1013' };
  refSlide.addText('Daftar Pustaka Utama', {
    x: 0.7, y: 0.7, w: 8.6, h: 0.6, fontSize: 26, color: 'F4F5F7', bold: true,
  });
  refSlide.addText(
    doc.citations
      .slice(0, 8)
      .map((c, i) => `${i + 1}. ${formatCitation(c, doc.citationStyle, i + 1)}`)
      .join('\n\n') || 'Belum ada referensi tercatat.',
    { x: 0.7, y: 1.5, w: 8.6, h: 3.5, fontSize: 11, color: 'D1D5DB', valign: 'top' },
  );

  const filename = `${slugifyFilename(doc.title, 'presentasi-akademik')}.pptx`;
  await pptx.writeFile({ fileName: filename });
  return filename;
}

/**
 * Exports a genuine multi-sheet Microsoft Excel (.xlsx) workbook with studio data.
 */
export function exportStudioWorkbookXlsx(params: {
  project: VideoProject;
  academicDoc: AcademicDocument;
  analyticsRows: AnalyticsVideoRow[];
  scheduledPosts: ScheduledPost[];
}): string {
  const wb = XLSX.utils.book_new();

  const analyticsSheet = XLSX.utils.json_to_sheet(
    params.analyticsRows.map((r) => ({
      Judul: r.title,
      Platform: r.platform,
      Tanggal: r.publishedDate,
      Tayangan: r.views,
      Suka: r.likes,
      Komentar: r.comments,
      Bagikan: r.shares,
      'Rata-rata Tonton (dtk)': r.avgWatchSec,
      Status: r.status,
    })),
  );
  XLSX.utils.book_append_sheet(wb, analyticsSheet, 'Analitik Video');

  const scheduleSheet = XLSX.utils.json_to_sheet(
    params.scheduledPosts.map((s) => ({
      Judul: s.title,
      Platform: s.platform,
      Tanggal: s.date,
      Waktu: s.time,
      Pengingat: s.reminderEnabled ? 'Aktif' : 'Nonaktif',
      Status: s.status,
      Caption: s.caption,
    })),
  );
  XLSX.utils.book_append_sheet(wb, scheduleSheet, 'Jadwal Publikasi');

  const storyboardSheet = XLSX.utils.json_to_sheet(
    params.project.scenes.map((sc, i) => ({
      No: i + 1,
      Adegan: sc.label,
      'Durasi (dtk)': sc.durationSec,
      'Gerak Kamera': sc.cameraMotion,
      Transisi: sc.transition,
      Narasi: sc.narration,
      'Catatan Visual': sc.visualPrompt,
    })),
  );
  XLSX.utils.book_append_sheet(wb, storyboardSheet, 'Storyboard');

  const litSheet = XLSX.utils.json_to_sheet(
    params.academicDoc.literature.map((lit) => ({
      Penulis: lit.authors,
      Tahun: lit.year,
      Judul: lit.title,
      Jurnal: lit.journal,
      Metode: lit.method,
      Temuan: lit.finding,
      Relevansi: lit.relevance,
      Tautan: lit.url ?? '',
    })),
  );
  XLSX.utils.book_append_sheet(wb, litSheet, 'Penelitian Terdahulu');

  const filename = `${slugifyFilename(params.project.title, 'hm-creatife-studio')}-data.xlsx`;
  XLSX.writeFile(wb, filename);
  return filename;
}
