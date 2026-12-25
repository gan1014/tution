"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getRepo } from "@/lib/data";
import { requireUser } from "@/lib/auth/session";
import { uploadPrivateFile, validatePrivateFile } from "@/lib/storage/private";

function ok() {
  return { ok: true as const };
}
function fail(message: string) {
  return { ok: false as const, error: message };
}

async function parentOnly() {
  try {
    return await requireUser("parent");
  } catch {
    return null;
  }
}

/** Homework submission by a parent for their own child. */
export async function submitHomeworkAction(_prev: unknown, formData: FormData) {
  const user = await parentOnly();
  if (!user) return fail("auth.invalid");

  const file = formData.get("file");
  const parsed = z
    .object({
      homework_id: z.string().min(1),
      student_id: z.string().min(1),
      note: z.string().max(1000).optional().or(z.literal("")),
      file_name: z.string().max(200).optional().or(z.literal("")),
      file_type: z.string().max(100).optional().or(z.literal("")),
    })
    .safeParse({
      homework_id: formData.get("homework_id"),
      student_id: formData.get("student_id"),
      note: formData.get("note") ?? "",
      file_name: formData.get("file_name") ?? "",
      file_type: formData.get("file_type") ?? "",
    });
  if (!parsed.success) return fail("hw.submitWork");

  const repo = await getRepo();
  const children = await repo.getMyChildren();
  if (!children.some((c) => c.id === parsed.data.student_id)) return fail("auth.invalid");

  const assigned = await repo.listHomework({ student_id: parsed.data.student_id });
  if (!assigned.some((h) => h.id === parsed.data.homework_id)) return fail("auth.invalid");

  let files: { path: string; label: string; type: string; size?: number }[] = [];
  if (file instanceof File && file.size > 0) {
    const fileErr = validatePrivateFile(file);
    if (fileErr) return fail(fileErr);
    try {
      const uploaded = await uploadPrivateFile(file, user.workspace_id, "homework-submissions", parsed.data.student_id);
      files = [uploaded];
    } catch (e) {
      return fail(e instanceof Error ? e.message : "Upload failed");
    }
  }

  try {
    await repo.submitHomework(parsed.data.homework_id, parsed.data.student_id, files, parsed.data.note || undefined);
  } catch (e) {
    return fail(e instanceof Error ? e.message : "hw.submitWork");
  }
  revalidatePath("/parent/homework");
  revalidatePath("/parent");
  revalidatePath("/teacher/homework");
  revalidatePath(`/teacher/homework/${parsed.data.homework_id}`);
  return { ...ok(), message: "hw.submitted" };
}

/** Leave request. */
export async function createLeaveAction(_prev: unknown, formData: FormData) {
  const user = await parentOnly();
  if (!user) return fail("auth.invalid");
  const parsed = z
    .object({
      student_id: z.string().min(1),
      start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      reason: z.string().min(3).max(1000),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("leave.empty");

  const repo = await getRepo();
  const children = await repo.getMyChildren();
  if (!children.some((c) => c.id === parsed.data.student_id)) return fail("auth.invalid");
  try {
    await repo.createLeave(parsed.data);
  } catch (e) {
    return fail(e instanceof Error ? e.message : "leave.empty");
  }
  revalidatePath("/parent/leave");
  revalidatePath("/parent");
  revalidatePath("/teacher/leave");
  return { ...ok(), message: "leave.request" };
}

/** Parent reports a payment — requires proof upload & stays pending until teacher verifies. */
export async function reportPaymentAction(_prev: unknown, formData: FormData) {
  const user = await parentOnly();
  if (!user) return fail("auth.invalid");

  const proofFile = formData.get("proof");
  const parsed = z
    .object({
      student_id: z.string().min(1),
      fee_period_id: z.string().optional().or(z.literal("")),
      amount: z.coerce.number().gt(0),
      method: z.enum(["cash", "upi", "other"]),
      paid_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      reference: z.string().max(120).optional().or(z.literal("")),
      notes: z.string().max(500).optional().or(z.literal("")),
      proof_name: z.string().max(200).optional().or(z.literal("")),
    })
    .safeParse({
      student_id: formData.get("student_id"),
      fee_period_id: formData.get("fee_period_id") ?? "",
      amount: formData.get("amount"),
      method: formData.get("method"),
      paid_on: formData.get("paid_on"),
      reference: formData.get("reference") ?? "",
      notes: formData.get("notes") ?? "",
      proof_name: formData.get("proof_name") ?? "",
    });
  if (!parsed.success) return fail("fees.reportPayment");

  const repo = await getRepo();
  const children = await repo.getMyChildren();
  if (!children.some((c) => c.id === parsed.data.student_id)) return fail("auth.invalid");

  // Validate fee_period_id belongs to this child and amount does not exceed remaining balance
  const feePeriods = await repo.listFeePeriods({ student_id: parsed.data.student_id });
  const periodId = parsed.data.fee_period_id || null;
  if (!periodId) {
    return fail("Please select an open fee period");
  }
  const period = feePeriods.find((fp) => fp.id === periodId);
  if (!period) return fail("Fee period does not belong to this child");
  const balance = period.balance ?? Math.max(0, period.amount - period.discount - (period.paid_amount ?? 0));
  if (parsed.data.amount > balance) {
    return fail("Amount exceeds remaining balance for this fee period");
  }

  let proofPath: string | null = null;
  let proofType: string | null = null;

  if (proofFile instanceof File && proofFile.size > 0) {
    const fileErr = validatePrivateFile(proofFile);
    if (fileErr) return fail(fileErr);
    try {
      const uploaded = await uploadPrivateFile(proofFile, user.workspace_id, "payment-proofs", parsed.data.student_id);
      proofPath = uploaded.path;
      proofType = uploaded.type;
    } catch (e) {
      return fail(e instanceof Error ? e.message : "Proof upload failed");
    }
  } else {
    return fail("Payment proof (JPG, PNG, WebP, or PDF under 10 MB) is required");
  }

  try {
    await repo.recordPayment(
      {
        student_id: parsed.data.student_id,
        fee_period_id: periodId,
        amount: parsed.data.amount,
        method: parsed.data.method,
        paid_on: parsed.data.paid_on,
        reference: parsed.data.reference || null,
        notes: parsed.data.notes || null,
        proof_path: proofPath,
        proof_content_type: proofType,
      },
      { as_parent: true }
    );
  } catch (e) {
    return fail(e instanceof Error ? e.message : "fees.reportPayment");
  }

  revalidatePath("/parent/fees");
  revalidatePath("/parent");
  revalidatePath("/teacher/fees");
  revalidatePath("/teacher");
  return { ...ok(), message: "fees.parentNote" };
}
