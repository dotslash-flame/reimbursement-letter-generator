import { NextRequest } from "next/server";
import { getServerSession } from "next-auth";
import { getToken } from "next-auth/jwt";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { getEnv } from "@/lib/env";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return new Response(JSON.stringify({ ok: false, error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const env = getEnv();
  const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID || env.GOOGLE_DRIVE_FOLDER_ID;
  if (!folderId) {
    return new Response(JSON.stringify({ ok: false, error: "Missing GOOGLE_DRIVE_FOLDER_ID" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    // Expect multipart/form-data with fields: file (docx), name (optional)
    const form = await req.formData();
    const file = form.get("file");
    const name = String(form.get("name") || `reimbursement-${Date.now()}.docx`);
    if (!(file instanceof File)) {
      return new Response(JSON.stringify({ ok: false, error: "Missing file" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const arrayBuffer = await file.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);

    // Read access token directly from JWT to avoid relying on client-exposed session
    const token = await getToken({ req, raw: false });
    const accessToken = token?.accessToken as string | undefined;
    if (!accessToken) {
      return new Response(JSON.stringify({ ok: false, error: "Missing access token" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Create metadata part
    const metadata = {
      name,
      parents: [folderId],
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    };

    // Multipart/related body
    const boundary = "-------314159265358979323846" + Math.random().toString(36).slice(2);
    const delimiter = `\r\n--${boundary}\r\n`;
    const closeDelimiter = `\r\n--${boundary}--`;

    const metaPart =
      `Content-Type: application/json; charset=UTF-8\r\n\r\n` + JSON.stringify(metadata);
    const fileHeader =
      `Content-Type: application/vnd.openxmlformats-officedocument.wordprocessingml.document\r\n\r\n`;

    const encoder = new TextEncoder();
    const metaBytes = encoder.encode(delimiter + metaPart + delimiter + fileHeader);
    const closeBytes = encoder.encode(closeDelimiter);

    // Concatenate into a single Uint8Array
    const bodyBytes = new Uint8Array(metaBytes.length + bytes.length + closeBytes.length);
    bodyBytes.set(metaBytes, 0);
    bodyBytes.set(bytes, metaBytes.length);
    bodyBytes.set(closeBytes, metaBytes.length + bytes.length);

    const uploadUrl = new URL("https://www.googleapis.com/upload/drive/v3/files");
    uploadUrl.searchParams.set("uploadType", "multipart");
    uploadUrl.searchParams.set("fields", "id,webViewLink,webContentLink,driveId,parents");
    // Support Shared Drives and items from all drives
    uploadUrl.searchParams.set("supportsAllDrives", "true");
    uploadUrl.searchParams.set("includeItemsFromAllDrives", "true");

    const uploadRes = await fetch(uploadUrl.toString(), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": `multipart/related; boundary=${boundary}`,
      },
      body: bodyBytes,
    });

    const json = await uploadRes.json();
    if (!uploadRes.ok) {
      console.error("Drive upload error:", json);
      return new Response(JSON.stringify({ ok: false, error: json?.error?.message || "Upload failed" }), {
        status: 502,
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ ok: true, file: json }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (e: unknown) {
    console.error(e);
    const errorMessage = e instanceof Error ? e.message : String(e);
    return new Response(JSON.stringify({ ok: false, error: errorMessage }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}
