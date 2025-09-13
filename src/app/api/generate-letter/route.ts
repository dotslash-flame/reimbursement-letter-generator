import { NextRequest } from "next/server";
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
import { writeFile, mkdir, readFile } from "fs/promises";
import path from "path";
import { getEnv } from "@/lib/env";
import imageSize from "image-size";
import sharp from "sharp";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();

    // Form fields
    const dateOfSubmission = String(form.get("dateOfSubmission") || "");
  const eventsJson = String(form.get("events") || "[]");
  const peopleJson = String(form.get("people") || "[]");
    const totalAmount = Number(form.get("totalAmount") || 0);
  const imageFiles = form.getAll("images").filter(Boolean) as File[];

    // Require minimum two images (e.g., one bill and one payment screenshot)
    if (!imageFiles || imageFiles.length < 2) {
      return new Response(
        JSON.stringify({
          ok: false,
          error:
            "Please attach at least two images: one bill and one payment confirmation screenshot.",
        }),
        { headers: { "Content-Type": "application/json" }, status: 400 }
      );
    }

    const events: Array<{ name: string; date: string; items: Array<{ name: string; cost: number }>; }> = JSON.parse(eventsJson);
    const people: Array<{ name: string; batch: string; email: string }>= JSON.parse(peopleJson);

    const env = getEnv();

    // Shared formatting helpers
    const normalSpacing = { before: 0, after: 200 }; // 0pt before, 10pt after
    const boldSpacing = { before: 240, after: 240 }; // 12pt before/after

    const p = (text: string) =>
      new Paragraph({
        children: [new TextRun({ text })],
        spacing: normalSpacing,
      });

    const pBold = (text: string) =>
      new Paragraph({
        children: [new TextRun({ text, bold: true })],
        spacing: boldSpacing,
      });

    // Header logo (top-right)
    const logoPath = path.join(process.cwd(), "public", "flame-logo.png");
    const logo = await readFile(logoPath);

    // Compose document
    const doc = new Document({
      styles: {
        // Set run defaults to Times New Roman 14pt
        default: {
          document: {
            run: {
              font: "Times New Roman",
              size: 28, // 14pt in half-points
            },
          },
        },
      },
      numbering: {
        config: [
          {
            reference: "dash-bullets",
            levels: [
              {
                level: 0,
                format: LevelFormat.BULLET,
                text: "-",
                alignment: AlignmentType.LEFT,
                style: {
                  paragraph: {
                    alignment: AlignmentType.LEFT,
                    indent: { left: 720, hanging: 360 }, // Indent list items by 0.63 cm
                  }
                }

              },
            ],
          },
        ],
      },
      sections: [
        {
          headers: {
            default: new Header({
              children: [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  children: [
                    new ImageRun({
                      data: logo,
                      type: "png",
                      transformation: { width: 160, height: 83 },
                    }),
                  ],
                }),
              ],
            }),
          },
          children: [
            // Title (bold paragraph, not a heading) with 12pt before/after
            pBold(`Subject: ${env.NEXT_PUBLIC_CLUB_NAME} Reimbursement`),

            new Paragraph({
              children: [
                new TextRun({ text: `Date of Submission: `, bold: true }),
                new TextRun(dateOfSubmission),
              ],
              spacing: normalSpacing,
            }),

            p("Dear ma’am,"),

            p(
              `As you may be aware, the ${env.NEXT_PUBLIC_CLUB_NAME} conducted the below-listed event(s) at FLAME University.`
            ),

            new Paragraph({
              children: [
                new TextRun({
                  text: `Please approve an amount of INR ${totalAmount.toFixed(
                    2
                  )}/- to be paid to ${env.TREASURER_NAME}, ${
                    env.TREASURER_STUDENT_ID
                  } for the below-listed items and services that were purchased for the event(s).`,
                }),
              ],
              spacing: normalSpacing,
            }),

            p(
              "Kindly transfer the amount to the Treasurer through the account details given below."
            ),

            // Account details as separate paragraphs
            ...buildAccountParagraphs(env),

            // Extra space before Thank you / Regards
            new Paragraph({ text: "", spacing: { before: 0, after: 400 } }),
            p("Thank you."),
            p("Regards,"),

            // Extra space before the signature name equal to above
            new Paragraph({ text: "", spacing: { before: 0, after: 400 } }),

            new Paragraph({
              children: [
                new TextRun({ text: "Dr. Vahideh Razmi", bold: true }),
              ],
              spacing: normalSpacing,
            }),

            new Paragraph({
              children: [
        new TextRun({
                  text: "Director, Student Affairs & Alumni Relations,",
                  italics: true,
                }),
            ],
              spacing: normalSpacing,
            }),

            new Paragraph({
              children: [
                new TextRun({ text: "FLAME University.", italics: true }),              
              ],
              spacing: normalSpacing,
            }),

            // Tables should appear after the entire letter and signature
            // Start tables on a new page
            new Paragraph({
              text: "",
              pageBreakBefore: true,
              spacing: normalSpacing,
            }),
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new TextRun({
                  text: "List of Events with Dates, Purchased Items & Services, and Cost Per Event",
                  bold: true,
                }),
              ],
              spacing: boldSpacing,
            }),
            buildEventsTable(events),
            new Paragraph({ text: "", spacing: normalSpacing }),
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new TextRun({
                  text: "List of Individuals to be Reimbursed by the Club Treasurer",
                  bold: true,
                }),
              ],
              spacing: boldSpacing,
            }),
            buildPeopleTable(people),

            // Attachments section after tables (embed images)
            new Paragraph({ text: "", spacing: normalSpacing }),
            new Paragraph({
              children: [
                new TextRun({
                  text: "Bills, Invoices & Transaction Confirmation Screenshots",
                  bold: true,
                }),
              ],
              spacing: boldSpacing,
              alignment: AlignmentType.CENTER,
            }),
            ...await buildImagesLayout(imageFiles),
          ],
        },
      ],
    });

    const buffer = await Packer.toBuffer(doc);
    const lettersDir = path.join(process.cwd(), "letters");
    await mkdir(lettersDir, { recursive: true });
    const fileName = `${env.NEXT_PUBLIC_CLUB_NAME.replace(/\s+/g, "-")}-reimbursement-${Date.now()}.docx`;
    const filePath = path.join(lettersDir, fileName);
    await writeFile(filePath, buffer);

    return new Response(
      JSON.stringify({ ok: true, path: `letters/${fileName}` }),
      { headers: { "Content-Type": "application/json" }, status: 200 }
    );
  } catch (err: any) {
    console.error(err);
    return new Response(JSON.stringify({ ok: false, error: err?.message || String(err) }), {
      headers: { "Content-Type": "application/json" },
      status: 500,
    });
  }
}

function buildEventsTable(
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
  });
}

function buildPeopleTable(people: Array<{ name: string; batch: string; email: string }>) {
  const header = new TableRow({
    children: [cell("Name"), cell("Batch"), cell("FLAME Email ID")],
  });
  const rows = people.map((p) =>
    new TableRow({ children: [cell(p.name), cell(p.batch), cell(p.email)] })
  );
  return new Table({
    rows: [header, ...rows],
    width: { size: 100, type: WidthType.PERCENTAGE },
  });
}

function buildAccountParagraphs(env: ReturnType<typeof getEnv>) {
  const spacing = { before: 0, after: 200 };
  return [
    new Paragraph({
      children: [
        new TextRun({ text: `Account Holder's Name: `, bold: true }),
        new TextRun(`${env.TREASURER_NAME}`),
      ],
      spacing,
    }),
    new Paragraph({
      children: [
        new TextRun({ text: `Account Number: `, bold: true }),
        new TextRun(`${env.TREASURER_ACCOUNT_NUMBER}`),
      ],
      spacing,
    }),
    new Paragraph({
      children: [
        new TextRun({ text: `Account Type: `, bold: true }),
        new TextRun(`${env.TREASURER_ACCOUNT_TYPE}`),
      ],
      spacing,
    }),
    new Paragraph({
      children: [
        new TextRun({ text: `Bank: `, bold: true }),
        new TextRun(`${env.TREASURER_BANK_NAME}`),
      ],
      spacing,
    }),
    new Paragraph({
      children: [
        new TextRun({ text: `Branch: `, bold: true }),
        new TextRun(`${env.TREASURER_BANK_BRANCH}`),
      ],
      spacing,
    }),
    new Paragraph({
      children: [
        new TextRun({ text: `IFSC Code: `, bold: true }),
        new TextRun(`${env.TREASURER_IFSC}`),
      ],
      spacing,
    }),
  ];
}

function cell(text: string) {
  // Split by newlines
  const parts = text.split("\n");
  return new TableCell({
    children: [
      new Paragraph({
        children: parts.flatMap((part, i) => [
          new TextRun({ text: ` ${part}` }),
          // Insert line break after each part except the last
          ...(i < parts.length - 1 ? [new TextRun({ break: 1 })] : []),
        ]),
        spacing: { before: 0, after: 200 },
      }),
    ],
  });
}
// Create a table cell with an unordered list using '-' bullets
function listCell(items: string[]) {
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
// Note: For simplicity, images are summarized above instead of embedded into the DOCX.
// Build a layout of images, placing two high-resolution images side by side when feasible
async function buildImagesLayout(files: File[]) {
  // Target content width approximations (in CSS px; docx lib converts internally)
  const PAGE_CONTENT_WIDTH = 600; // ~6.25in at 96dpi
  const GUTTER = 16;
  const HALF_WIDTH = Math.floor((PAGE_CONTENT_WIDTH - GUTTER) / 2);
  // Enforce maximum dimensions for images; images larger than these will be scaled down.
  const MAX_IMAGE_WIDTH = HALF_WIDTH; // fixed width so two images fit side-by-side
  const MAX_IMAGE_HEIGHT = 300; // cap height to avoid overly tall images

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
    if (!docxType) continue; // skip unsupported

    const ab = await f.arrayBuffer();
    const inputBuf = Buffer.from(ab);

    // Normalize orientation and strip metadata using sharp
    // rotate() will honor EXIF orientation and rotate pixels accordingly; with metadata({ exif: undefined }) we drop EXIF entirely
    const normalized = await sharp(inputBuf)
      .rotate() // auto-orient based on EXIF
      .withMetadata({ exif: undefined, icc: undefined }) // strip orientation and other metadata
      .toFormat(docxType === "jpg" ? "jpeg" : docxType) // ensure stable output format
      .toBuffer();

    // Get dimensions after normalization
    const dim = imageSize(normalized);
    const w = dim.width || PAGE_CONTENT_WIDTH;
    const h = dim.height || Math.floor((PAGE_CONTENT_WIDTH * 3) / 4);

  // Scale to fit within both width and height caps while preserving aspect ratio
  const widthScale = MAX_IMAGE_WIDTH / w;
  const heightScale = MAX_IMAGE_HEIGHT / h;
  const scale = Math.min(1, widthScale, heightScale);
  const targetWidth = Math.round(w * scale);
  const scaledHeight = Math.round(h * scale);
    // For docx, map jpeg back to 'jpg'
    const typeForDocx = (docxType === "jpg" ? "jpg" : docxType);

    imgs.push({ buf: normalized, type: typeForDocx, origWidth: w, origHeight: h, targetWidth, scaledHeight });
  }

  // Sort by scaled height and pair adjacent images (closest heights)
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
