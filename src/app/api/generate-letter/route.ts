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

            // Attachments section after tables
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
            new Paragraph({
              children: [
                new TextRun({
                  text: imageFiles.length
                    ? `${imageFiles.length} attachment(s) provided with the submission.`
                    : "<No attachments provided>",
                }),
              ],
              spacing: normalSpacing,
            }),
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
