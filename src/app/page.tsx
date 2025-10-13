"use client";

import * as React from "react";
import { useForm, useFieldArray } from "react-hook-form";
import type { UseFormReturn } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useSession, signIn } from "next-auth/react";

const itemSchema = z.object({ name: z.string().min(1), cost: z.coerce.number().nonnegative() });
const eventSchema = z.object({ name: z.string().min(1), date: z.string().min(1), items: z.array(itemSchema).min(1) });
const personSchema = z.object({ name: z.string().min(1), batch: z.string().min(1), email: z.string().email() });
const formSchema = z.object({
  clubName: z.string().min(1, "Club name is required"),
  treasurerName: z.string().min(1),
  treasurerStudentId: z.string().min(1),
  treasurerBankName: z.string().min(1),
  treasurerBankBranch: z.string().min(1),
  treasurerAccountNumber: z.string().min(1),
  treasurerAccountType: z.string().min(1),
  treasurerIFSC: z.string().min(1),
  dateOfSubmission: z.string().min(1),
  events: z.array(eventSchema).min(1),
  people: z.array(personSchema).min(1),
  images: z.unknown().optional(),
});

type FormValues = z.infer<typeof formSchema>;

export default function Home() {
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [generatedBlob, setGeneratedBlob] = React.useState<Blob | null>(null);
  const [generatedFileName, setGeneratedFileName] = React.useState<string | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const { data: session } = useSession();

  const form = useForm<FormValues>({
    defaultValues: {
      clubName: "",
      treasurerName: "",
      treasurerStudentId: "",
      treasurerBankName: "",
      treasurerBankBranch: "",
      treasurerAccountNumber: "",
      treasurerAccountType: "",
      treasurerIFSC: "",
      dateOfSubmission: new Date().toISOString().slice(0, 10),
      events: [
        { name: "", date: new Date().toISOString().slice(0, 10), items: [{ name: "", cost: 0 }] },
      ],
      people: [{ name: "", batch: "", email: "" }],
    },
  });

  const eventsFA = useFieldArray({ control: form.control, name: "events" });
  const peopleFA = useFieldArray({ control: form.control, name: "people" });

  function totalAmount(values: FormValues) {
    return values.events.reduce((sum, ev) => sum + ev.items.reduce((s, i) => s + (Number(i.cost) || 0), 0), 0);
  }

  async function onSubmit(values: FormValues) {
    // Runtime validation
    const parsed = formSchema.safeParse(values);
    if (!parsed.success) {
      alert("Please fill all required fields correctly.");
      return;
    }
    // Client-side check: require at least two images
    const fileInputEl = document.getElementById("images") as HTMLInputElement | null;
    const count = fileInputEl?.files?.length ?? 0;
    if (count < 2) {
      alert("Please attach at least two images: one bill and one payment confirmation screenshot.");
      return;
    }
    setIsSubmitting(true);
  setGeneratedBlob(null);
  setGeneratedFileName(null);
    const fd = new FormData();
  fd.append("clubName", parsed.data.clubName);
  fd.append("treasurerName", parsed.data.treasurerName);
  fd.append("treasurerStudentId", parsed.data.treasurerStudentId);
  fd.append("treasurerBankName", parsed.data.treasurerBankName);
  fd.append("treasurerBankBranch", parsed.data.treasurerBankBranch);
  fd.append("treasurerAccountNumber", parsed.data.treasurerAccountNumber);
  fd.append("treasurerAccountType", parsed.data.treasurerAccountType);
  fd.append("treasurerIFSC", parsed.data.treasurerIFSC);
  fd.append("dateOfSubmission", parsed.data.dateOfSubmission);
    fd.append("events", JSON.stringify(parsed.data.events));
    fd.append("people", JSON.stringify(parsed.data.people));
    fd.append("totalAmount", String(totalAmount(parsed.data)));
    const fileInput = (document.getElementById("images") as HTMLInputElement | null);
    const files = fileInput?.files;
    if (files) {
      Array.from(files).forEach((f) => fd.append("images", f));
    }

    const res = await fetch("/api/generate-letter", { method: "POST", body: fd });
    setIsSubmitting(false);
    if (!res.ok) {
      const txt = await res.text();
      alert(txt || "Failed to generate letter");
      return;
    }
    // Response is the .docx bytes; attempt to infer filename from Content-Disposition
    const cd = res.headers.get("Content-Disposition") || "";
    const match = cd.match(/filename="?([^";]+)"?/i);
    const fileName = match?.[1] || `reimbursement-${Date.now()}.docx`;
    const blob = await res.blob();
    setGeneratedBlob(blob);
    setGeneratedFileName(fileName);
  }

  const clubName = form.watch("clubName") || "Your Club";

  const values = form.watch();
  const total = totalAmount(values);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">{clubName} — Reimbursement Letter</h1>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="space-y-6"
      >
        <Card>
          <CardHeader>
            <CardTitle>Submission Details</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="clubName">Club Name</Label>
              <Input id="clubName" placeholder="Enter club name" {...form.register("clubName")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="dateOfSubmission">Date of Submission</Label>
              <Input id="dateOfSubmission" type="date" {...form.register("dateOfSubmission")} />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="images">Bills / Screenshots (multiple)</Label>
              <Input id="images" type="file" multiple accept="image/*" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Treasurer & Bank Details</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="treasurerName">Treasurer Name</Label>
              <Input id="treasurerName" placeholder="Enter treasurer's full name" {...form.register("treasurerName")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="treasurerStudentId">Treasurer Student ID</Label>
              <Input id="treasurerStudentId" placeholder="Enter student ID" {...form.register("treasurerStudentId")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="treasurerBankName">Bank Name</Label>
              <Input id="treasurerBankName" placeholder="Enter bank name" {...form.register("treasurerBankName")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="treasurerBankBranch">Bank Branch</Label>
              <Input id="treasurerBankBranch" placeholder="Enter bank branch" {...form.register("treasurerBankBranch")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="treasurerAccountNumber">Account Number</Label>
              <Input id="treasurerAccountNumber" placeholder="Enter account number" {...form.register("treasurerAccountNumber")} />
            </div>
            <div className="space-y-2">
              <Label>Account Type</Label>
              <div className="flex items-center gap-6">
                <label className="flex items-center gap-2">
                  <input type="radio" value="Savings" {...form.register("treasurerAccountType")} />
                  <span>Savings</span>
                </label>
                <label className="flex items-center gap-2">
                  <input type="radio" value="Current" {...form.register("treasurerAccountType")} />
                  <span>Current</span>
                </label>
              </div>
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="treasurerIFSC">IFSC Code</Label>
              <Input id="treasurerIFSC" placeholder="Enter IFSC code (e.g., HDFC0000123)" {...form.register("treasurerIFSC")} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex items-center justify-between">
            <CardTitle>Events & Items</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {eventsFA.fields.map((field, idx) => (
              <EventSection
                key={field.id}
                form={form}
                index={idx}
                onRemoveEvent={() => eventsFA.remove(idx)}
              />
            ))}
            <Button type="button" variant="outline" onClick={() => eventsFA.append({ name: "", date: new Date().toISOString().slice(0, 10), items: [{ name: "", cost: 0 }] })}>
              Add Event
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Individuals to be Reimbursed</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {peopleFA.fields.map((field, idx) => (
              <div key={field.id} className="grid gap-4 sm:grid-cols-10">
                <div className="sm:col-span-4">
                  <Label className="sr-only">Name</Label>
                  <Input placeholder="Full name" {...form.register(`people.${idx}.name` as const)} />
                </div>
                <div className="sm:col-span-2">
                  <Label className="sr-only">Batch</Label>
                  <Input placeholder="Batch" {...form.register(`people.${idx}.batch` as const)} />
                </div>
                <div className="sm:col-span-3">
                  <Label className="sr-only">Email</Label>
                  <Input placeholder="FLAME email" type="email" {...form.register(`people.${idx}.email` as const)} />
                </div>
                <div className="sm:col-span-1 flex items-center">
                  <Button type="button" variant="ghost" onClick={() => peopleFA.remove(idx)}>
                    Remove
                  </Button>
                </div>
              </div>
            ))}
            <Button type="button" variant="outline" onClick={() => peopleFA.append({ name: "", batch: "", email: "" })}>
              Add Person
            </Button>
          </CardContent>
        </Card>

        <div className="flex items-center justify-between">
          <div className="text-sm text-neutral-600 dark:text-neutral-300">Total amount: INR {total.toFixed(2)}</div>
          <Button disabled={isSubmitting} type="submit">
            {isSubmitting ? "Generating…" : "Generate Letter"}
          </Button>
        </div>
      </form>
      {generatedBlob && (
        <div className="rounded-md border p-4 space-y-3 text-sm">
          <div className="flex gap-2 flex-wrap">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                if (!generatedBlob) return;
                const url = URL.createObjectURL(generatedBlob);
                const a = document.createElement("a");
                a.href = url;
                a.download = generatedFileName || "letter.docx";
                document.body.appendChild(a);
                a.click();
                a.remove();
                URL.revokeObjectURL(url);
              }}
            >
              Download .docx
            </Button>
            <Button
              type="button"
              disabled={!session || uploading}
              onClick={async () => {
                if (!session) {
                  signIn("google");
                  return;
                }
                if (!generatedBlob) return;
                setUploading(true);
                try {
                  const fd = new FormData();
                  fd.append(
                    "file",
                    new File(
                      [generatedBlob],
                      generatedFileName || "letter.docx",
                      {
                        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                      }
                    )
                  );
                  fd.append("name", generatedFileName || "letter.docx");
                  const res = await fetch("/api/upload-to-drive", { method: "POST", body: fd });
                  const json = await res.json();
                  if (json?.ok) {
                    alert("Uploaded to Drive. You can manage sharing in Google Drive.");
                    if (json.file?.webViewLink) {
                      window.open(json.file.webViewLink, "_blank");
                    }
                  } else {
                    alert(json?.error || "Upload failed");
                  }
                } catch (e: unknown) {
                  const errorMessage = e instanceof Error ? e.message : String(e);
                  alert(errorMessage);
                } finally {
                  setUploading(false);
                }
              }}
            >
              {session ? (uploading ? "Uploading…" : "Upload to Google Drive") : "Sign in to upload"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

type EventSectionProps = {
  form: UseFormReturn<FormValues>;
  index: number;
  onRemoveEvent: () => void;
};

function EventSection({ form, index, onRemoveEvent }: EventSectionProps) {
  const itemsFA = useFieldArray({ control: form.control, name: `events.${index}.items` as const });

  return (
    <div className="rounded-md border p-4 space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Label>Event Name</Label>
          <Input {...form.register(`events.${index}.name` as const)} />
        </div>
        <div className="space-y-2">
          <Label>Date</Label>
          <Input type="date" {...form.register(`events.${index}.date` as const)} />
        </div>
        <div className="flex items-end justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => itemsFA.append({ name: "", cost: 0 })}>
            Add Item
          </Button>
          <Button type="button" variant="ghost" onClick={onRemoveEvent}>
            Remove Event
          </Button>
        </div>
      </div>
      <div className="space-y-3">
        {itemsFA.fields.map((it, j) => (
          <div key={it.id} className="grid gap-3 sm:grid-cols-6">
            <div className="sm:col-span-4">
              <Label className="sr-only">Item Name</Label>
              <Input placeholder="Item description" {...form.register(`events.${index}.items.${j}.name` as const)} />
            </div>
            <div className="sm:col-span-2">
              <Label className="sr-only">Cost</Label>
              <Input type="number" step="0.01" min={0} {...form.register(`events.${index}.items.${j}.cost` as const, { valueAsNumber: true })} />
            </div>
            <div className="sm:col-span-6 flex justify-end">
              <Button type="button" variant="ghost" onClick={() => itemsFA.remove(j)}>
                Remove Item
              </Button>
            </div>
          </div>
        ))}
        {itemsFA.fields.length === 0 && (
          <Button type="button" variant="outline" onClick={() => itemsFA.append({ name: "", cost: 0 })}>
            Add first item
          </Button>
        )}
      </div>
    </div>
  );
}
 
