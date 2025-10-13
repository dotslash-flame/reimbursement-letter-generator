import {
  AlignmentType,
  Document,
  Header,
  ImageRun,
  LevelFormat,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import imageSize from "image-size";
import sharp from "sharp";
// Removed env dependency; helpers now accept explicit values

export function buildEventsTable(
  events: Array<{
    name: string;
    date: string;
    items: Array<{ name: string; cost: number }>;
  }>
) {
  const header = new TableRow({
    children: [
      cell("Event"),
      cell("Date"),
      cell("Purchased Items & Services and Cost"),
    ],
  });

  const rows = events.map((ev) =>
    new TableRow({
      children: [
        cell(ev.name),
        cell(ev.date),
        listCell(
          ev.items.map(
            (it) => `${it.name} - INR ${Number(it.cost).toFixed(2)}/-`
          )
        ),
      ],
    })
  );

  return new Table({
    rows: [header, ...rows],
    width: { size: 100, type: WidthType.PERCENTAGE },
    columnWidths: [2500, 1500, 6000], // Fixed column widths in DXA units (twentieths of a point)
  });
}

export function buildPeopleTable(people: Array<{ name: string; batch: string; email: string }>) {
  const header = new TableRow({
    children: [cell("Name"), cell("Batch"), cell("FLAME Email ID")],
  });
  const rows = people.map((p) =>
    new TableRow({ children: [cell(p.name), cell(p.batch), cell(p.email)] })
  );
  return new Table({
    rows: [header, ...rows],
    width: { size: 100, type: WidthType.PERCENTAGE },
    columnWidths: [3000, 2000, 5000], // Fixed column widths in DXA units
  });
}

export type TreasurerAccountInfo = {
  treasurerName: string;
  treasurerAccountNumber: string;
  treasurerAccountType: string;
  treasurerBankName: string;
  treasurerBankBranch: string;
  treasurerIFSC: string;
};

export function buildAccountParagraphs(info: TreasurerAccountInfo) {
  const spacing = { before: 0, after: 200 };
  return [
    new Paragraph({
      children: [
        new TextRun({ text: `Account Holder's Name: `, bold: true }),
        new TextRun(`${info.treasurerName}`),
      ],
      spacing,
    }),
    new Paragraph({
      children: [
        new TextRun({ text: `Account Number: `, bold: true }),
        new TextRun(`${info.treasurerAccountNumber}`),
      ],
      spacing,
    }),
    new Paragraph({
      children: [
        new TextRun({ text: `Account Type: `, bold: true }),
        new TextRun(`${info.treasurerAccountType}`),
      ],
      spacing,
    }),
    new Paragraph({
      children: [
        new TextRun({ text: `Bank: `, bold: true }),
        new TextRun(`${info.treasurerBankName}`),
      ],
      spacing,
    }),
    new Paragraph({
      children: [
        new TextRun({ text: `Branch: `, bold: true }),
        new TextRun(`${info.treasurerBankBranch}`),
      ],
      spacing,
    }),
    new Paragraph({
      children: [
        new TextRun({ text: `IFSC Code: `, bold: true }),
        new TextRun(`${info.treasurerIFSC}`),
      ],
      spacing,
    }),
  ];
}

export function cell(text: string) {
  const parts = text.split("\n");
  return new TableCell({
    children: [
      new Paragraph({
        children: parts.flatMap((part, i) => [
          new TextRun({ text: ` ${part}` }),
          ...(i < parts.length - 1 ? [new TextRun({ break: 1 })] : []),
        ]),
        spacing: { before: 0, after: 200 },
      }),
    ],
  });
}

export function listCell(items: string[]) {
  return new TableCell({
    children: items.map(
      (text) =>
        new Paragraph({
          text,
          numbering: { reference: "dash-bullets", level: 0 },
          spacing: { before: 0, after: 200 },
        })
    ),
  });
}

export async function buildImagesLayout(files: File[]) {
  const PAGE_CONTENT_WIDTH = 600;
  const GUTTER = 16;
  const HALF_WIDTH = Math.floor((PAGE_CONTENT_WIDTH - GUTTER) / 2);
  const MAX_IMAGE_WIDTH = HALF_WIDTH;
  const MAX_IMAGE_HEIGHT = 300;

  type Img = {
    buf: Buffer;
    type: "png" | "jpg" | "gif";
    origWidth: number;
    origHeight: number;
    targetWidth: number;
    scaledHeight: number;
  };

  const imgs: Img[] = [];

  for (const f of files) {
    const mime = (f.type || "").toLowerCase();
    let docxType: "png" | "jpg" | "gif" | null = null;
    if (mime.includes("png")) docxType = "png";
    else if (mime.includes("jpg") || mime.includes("jpeg")) docxType = "jpg";
    else if (mime.includes("gif")) docxType = "gif";
    if (!docxType) continue;

    const ab = await f.arrayBuffer();
    const inputBuf = Buffer.from(ab);

    const normalized = await sharp(inputBuf)
      .rotate()
      .withMetadata({ exif: undefined, icc: undefined })
      .toFormat(docxType === "jpg" ? "jpeg" : docxType)
      .toBuffer();

    const dim = imageSize(normalized);
    const w = dim.width || PAGE_CONTENT_WIDTH;
    const h = dim.height || Math.floor((PAGE_CONTENT_WIDTH * 3) / 4);

    const widthScale = MAX_IMAGE_WIDTH / w;
    const heightScale = MAX_IMAGE_HEIGHT / h;
    const scale = Math.min(1, widthScale, heightScale);
    const targetWidth = Math.round(w * scale);
    const scaledHeight = Math.round(h * scale);
    const typeForDocx = docxType === "jpg" ? "jpg" : docxType;

    imgs.push({ buf: normalized, type: typeForDocx, origWidth: w, origHeight: h, targetWidth, scaledHeight });
  }

  imgs.sort((a, b) => a.scaledHeight - b.scaledHeight);

  const pairs: Array<[Img, Img] | [Img]> = [];
  for (let i = 0; i < imgs.length; i += 2) {
    if (i + 1 < imgs.length) pairs.push([imgs[i], imgs[i + 1]]);
    else pairs.push([imgs[i]]);
  }

  const nodes: Array<Paragraph | Table> = [];
  for (const p of pairs) {
    if (p.length === 2) {
      const [a, b] = p;
      nodes.push(
        new Table({
          rows: [
            new TableRow({
              children: [
                new TableCell({
                  children: [
                    new Paragraph({
                      children: [
                        new ImageRun({ data: a.buf, type: a.type, transformation: { width: a.targetWidth, height: a.scaledHeight } }),
                      ],
                      spacing: { before: 0, after: 200 },
                    }),
                  ],
                }),
                new TableCell({
                  children: [
                    new Paragraph({
                      children: [
                        new ImageRun({ data: b.buf, type: b.type, transformation: { width: b.targetWidth, height: b.scaledHeight } }),
                      ],
                      spacing: { before: 0, after: 200 },
                    }),
                  ],
                }),
              ],
            }),
          ],
          width: { size: 100, type: WidthType.PERCENTAGE },
          columnWidths: [5000, 5000], // Equal width columns for images
        })
      );
    } else {
      const [a] = p;
      nodes.push(
        new Paragraph({
          children: [
            new ImageRun({ data: a.buf, type: a.type, transformation: { width: a.targetWidth, height: a.scaledHeight } }),
          ],
          spacing: { before: 0, after: 200 },
        })
      );
    }
  }

  if (!nodes.length) {
    nodes.push(
      new Paragraph({
        children: [new TextRun({ text: "<No embeddable image types provided>", italics: true })],
        spacing: { before: 0, after: 200 },
      })
    );
  }

  return nodes;
}
