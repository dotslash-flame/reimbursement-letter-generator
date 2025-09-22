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

import { NextRequest } from "next/server";
import { createReimbursementDoc } from "@/lib/createReimbursementDoc";

import { writeFile, mkdir, readFile } from "fs/promises";
import path from "path";
// Removed env usage for club/treasurer; values come from the form

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();

    // Form fields
    const dateOfSubmission = String(form.get("dateOfSubmission") || "");
  const clubName = String(form.get("clubName") || "");
  const treasurerName = String(form.get("treasurerName") || "");
  const treasurerStudentId = String(form.get("treasurerStudentId") || "");
  const treasurerBankName = String(form.get("treasurerBankName") || "");
  const treasurerBankBranch = String(form.get("treasurerBankBranch") || "");
  const treasurerAccountNumber = String(form.get("treasurerAccountNumber") || "");
  const treasurerAccountType = String(form.get("treasurerAccountType") || "");
  const treasurerIFSC = String(form.get("treasurerIFSC") || "");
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

    const buffer = await createReimbursementDoc({
      clubName,
      dateOfSubmission,
      events,
      people,
      totalAmount,
      imageFiles,
      treasurer: {
        treasurerName,
        treasurerStudentId,
        treasurerBankName,
        treasurerBankBranch,
        treasurerAccountNumber,
        treasurerAccountType,
        treasurerIFSC,
      },
    });
    const lettersDir = path.join(process.cwd(), "letters");
    await mkdir(lettersDir, { recursive: true });
    const safeClub = (clubName || "Club").replace(/\s+/g, "-");
    const fileName = `${safeClub}-reimbursement-${Date.now()}.docx`;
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
