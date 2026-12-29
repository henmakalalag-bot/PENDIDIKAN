import {
  AlignmentType,
  Document,
  HeadingLevel,
  Packer,
  PageBreak,
  Paragraph,
  TextRun,
} from 'docx';
import type { BookChapter, BookProject } from '../types/studio';
import { downloadBlob, downloadTextFile, slugifyFilename } from './videoExporter';

export function countBookStats(chapters: BookChapter[]): {
  words: number;
  readingMinutes: number;
  completedChapters: number;
} {
  let words = 0;
  let completedChapters = 0;
  for (const ch of chapters) {
    const trimmed = ch.content.trim();
    if (trimmed) {
      const count = trimmed.split(/\s+/).filter(Boolean).length;
      words += count;
      if (count >= 25) completedChapters += 1;
    }
  }
  const readingMinutes = Math.max(words > 0 ? 1 : 0, Math.ceil(words / 200));
  return { words, readingMinutes, completedChapters };
}

export function formatBookMarkdown(book: BookProject): string {
  const lines: string[] = [
    `# ${book.title}`,
    book.subtitle ? `_${book.subtitle}_` : '',
    '',
    `**Penulis:** ${book.author}`,
    `**Penerbit / Instansi:** ${book.publisher}`,
    `**Kategori:** ${book.genre} | **Pembaca:** ${book.audience}`,
    '',
    '## Sinopsis',
    book.synopsis || '(Belum diisi)',
    '',
    '## Daftar Isi',
    ...book.chapters.map((ch) => `- Bab ${ch.number}: ${ch.title}`),
    '',
  ];

  for (const ch of book.chapters) {
    lines.push(`---`, '', `## Bab ${ch.number}: ${ch.title}`);
    if (ch.summary) lines.push(`_${ch.summary}_`, '');
    lines.push(ch.content.trim() || '(Isi bab belum ditulis.)', '');
    if (ch.keyTakeaways.length > 0) {
      lines.push('### Poin Penting', ...ch.keyTakeaways.map((p) => `- ${p}`), '');
    }
    if (ch.reflectionPrompt.trim()) {
      lines.push('### Latihan & Refleksi', ch.reflectionPrompt.trim(), '');
    }
  }

  return lines.join('\n');
}

export function downloadBookMarkdown(book: BookProject): string {
  const filename = `buku-${slugifyFilename(book.title, 'hm-studio')}.md`;
  downloadTextFile(formatBookMarkdown(book), filename, 'text/markdown;charset=utf-8');
  return filename;
}

export async function exportBookDocx(book: BookProject): Promise<string> {
  const children: Paragraph[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 1400, after: 180 },
      children: [
        new TextRun({
          text: book.genre.toUpperCase(),
          bold: true,
          size: 20,
          color: 'B91C1C',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      heading: HeadingLevel.TITLE,
      spacing: { after: 180 },
      children: [new TextRun({ text: book.title, bold: true, size: 42 })],
    }),
  ];

  if (book.subtitle.trim()) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 600 },
        children: [new TextRun({ text: book.subtitle.trim(), italics: true, size: 26, color: '4B5563' })],
      }),
    );
  }

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 900, after: 100 },
      children: [new TextRun({ text: book.author || 'Penulis', bold: true, size: 24 })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 120 },
      children: [
        new TextRun({
          text: `${book.publisher || 'Penerbit Mandiri'} · HM Creatife Studio`,
          size: 20,
          color: '6B7280',
        }),
      ],
    }),
    new Paragraph({ children: [new PageBreak()] }),
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 180 },
      children: [new TextRun({ text: 'Sinopsis', bold: true, size: 28 })],
    }),
    new Paragraph({
      alignment: AlignmentType.JUSTIFIED,
      spacing: { after: 360, line: 340 },
      children: [new TextRun({ text: book.synopsis || '(Belum diisi)', size: 22 })],
    }),
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 160 },
      children: [new TextRun({ text: 'Daftar Isi', bold: true, size: 28 })],
    }),
    ...book.chapters.map(
      (ch) =>
        new Paragraph({
          spacing: { after: 100 },
          children: [new TextRun({ text: `Bab ${ch.number}. ${ch.title}`, size: 22 })],
        }),
    ),
  );

  for (const ch of book.chapters) {
    children.push(
      new Paragraph({ children: [new PageBreak()] }),
      new Paragraph({
        spacing: { after: 80 },
        children: [
          new TextRun({
            text: `BAB ${ch.number}`,
            bold: true,
            size: 20,
            color: 'B91C1C',
          }),
        ],
      }),
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        spacing: { after: 220 },
        children: [new TextRun({ text: ch.title, bold: true, size: 32 })],
      }),
    );

    if (ch.summary.trim()) {
      children.push(
        new Paragraph({
          spacing: { after: 220 },
          children: [new TextRun({ text: ch.summary.trim(), italics: true, color: '4B5563', size: 21 })],
        }),
      );
    }

    const body = ch.content.trim();
    if (!body) {
      children.push(
        new Paragraph({
          spacing: { after: 140 },
          children: [new TextRun({ text: '(Isi bab belum ditulis.)', italics: true, color: '6B7280', size: 22 })],
        }),
      );
    } else {
      for (const para of body.split(/\n{2,}/)) {
        children.push(
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            spacing: { after: 180, line: 340 },
            children: [new TextRun({ text: para.replace(/\n/g, ' '), size: 22 })],
          }),
        );
      }
    }

    if (ch.keyTakeaways.length > 0) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 280, after: 100 },
          children: [new TextRun({ text: 'Poin Penting', bold: true, size: 24 })],
        }),
        ...ch.keyTakeaways.map(
          (item) =>
            new Paragraph({
              spacing: { after: 80 },
              indent: { left: 320 },
              children: [new TextRun({ text: `• ${item}`, size: 21 })],
            }),
        ),
      );
    }

    if (ch.reflectionPrompt.trim()) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 240, after: 100 },
          children: [new TextRun({ text: 'Latihan & Refleksi', bold: true, size: 24 })],
        }),
        new Paragraph({
          spacing: { after: 120 },
          children: [new TextRun({ text: ch.reflectionPrompt.trim(), italics: true, size: 21 })],
        }),
      );
    }
  }

  const document = new Document({
    sections: [{ properties: {}, children }],
  });

  const blob = await Packer.toBlob(document);
  const filename = `buku-${slugifyFilename(book.title, 'hm-studio')}.docx`;
  downloadBlob(blob, filename);
  return filename;
}
