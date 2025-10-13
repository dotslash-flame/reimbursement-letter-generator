import { NextRequest } from "next/server";
import path from "path";
import { readFile, stat } from "fs/promises";

export const runtime = "nodejs";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
    const resolvedParams = await params;
    const parts = resolvedParams.path || [];
    // Basic path traversal guard
    if (
        parts.length === 0 ||
        parts.some((p) => p.includes("..") || p.includes("/") || p.includes("\\"))
    ) {
        return new Response("Not Found", { status: 404 });
    }

    const lettersDir = path.join(process.cwd(), "letters");
    const filePath = path.join(lettersDir, ...parts);

    try {
        const st = await stat(filePath);
        if (!st.isFile()) throw new Error("Not a file");
        const data = await readFile(filePath);
        const fileName = parts[parts.length - 1];
        const headers = new Headers();
        headers.set(
            "Content-Type",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        );
        headers.set("Content-Length", String(data.byteLength));
        headers.set("Content-Disposition", `inline; filename="${encodeURIComponent(fileName)}"`);
        const ab = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
        return new Response(ab as unknown as BodyInit, { status: 200, headers });
    } catch {
        return new Response("Not Found", { status: 404 });
    }
}
