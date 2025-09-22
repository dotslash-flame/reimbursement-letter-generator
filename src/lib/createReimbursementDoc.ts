import {
  AlignmentType,
  Document,
  Header,
  ImageRun,
  Packer,
  Paragraph,
  TextRun,
  LevelFormat,
  WidthType,
} from "docx";
import { readFile } from "fs/promises";
import path from "path";
import {
  buildEventsTable,
  buildPeopleTable,
  buildAccountParagraphs,
  buildImagesLayout,
} from "@/lib/docxHelpers";
import type { TreasurerAccountInfo } from "@/lib/docxHelpers";

export interface ReimbursementDocParams {
  clubName: string;
  dateOfSubmission: string;
  events: Array<{ name: string; date: string; items: Array<{ name: string; cost: number }> }>;
  people: Array<{ name: string; batch: string; email: string }>;
  totalAmount: number;
  imageFiles: File[];
  treasurer: TreasurerAccountInfo & { treasurerStudentId: string };
}

export async function createReimbursementDoc({
  clubName,
  dateOfSubmission,
  events,
  people,
  totalAmount,
  imageFiles,
  treasurer,
}: ReimbursementDocParams): Promise<Buffer> {
  const normalSpacing = { before: 0, after: 200 };
  const boldSpacing = { before: 240, after: 240 };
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

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: {
            font: "Times New Roman",
            size: 28,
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
                  indent: { left: 720, hanging: 360 },
                },
              },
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
          pBold(`Subject: ${clubName} Reimbursement`),
          new Paragraph({
            children: [
              new TextRun({ text: `Date of Submission: `, bold: true }),
              new TextRun(dateOfSubmission),
            ],
            spacing: normalSpacing,
          }),
          p("Dear ma’am,"),
          p(
            `As you may be aware, the ${clubName} conducted the below-listed event(s) at FLAME University.`
          ),
          new Paragraph({
            children: [
              new TextRun({
                text: `Please approve an amount of INR ${totalAmount.toFixed(2)}/- to be paid to ${treasurer.treasurerName}, ${treasurer.treasurerStudentId} for the below-listed items and services that were purchased for the event(s).`,
              }),
            ],
            spacing: normalSpacing,
          }),
          p("Kindly transfer the amount to the Treasurer through the account details given below."),
          ...buildAccountParagraphs({
            treasurerName: treasurer.treasurerName,
            treasurerAccountNumber: treasurer.treasurerAccountNumber,
            treasurerAccountType: treasurer.treasurerAccountType,
            treasurerBankName: treasurer.treasurerBankName,
            treasurerBankBranch: treasurer.treasurerBankBranch,
            treasurerIFSC: treasurer.treasurerIFSC,
          }),
          new Paragraph({ text: "", spacing: { before: 0, after: 400 } }),
          p("Thank you."),
          p("Regards,"),
          new Paragraph({ text: "", spacing: { before: 0, after: 400 } }),
          new Paragraph({
            children: [new TextRun({ text: "Dr. Vahideh Razmi", bold: true })],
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
            children: [new TextRun({ text: "FLAME University.", italics: true })],
            spacing: normalSpacing,
          }),
          new Paragraph({ text: "", pageBreakBefore: true, spacing: normalSpacing }),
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

  return await Packer.toBuffer(doc);
}
