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
      dateOfSubmission,
      events,
      people,
      totalAmount,
      imageFiles,
    });
    const env = getEnv();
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
