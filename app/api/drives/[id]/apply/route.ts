import { NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/session";
import { driveApplicationSchema } from "@/lib/validation";
import { hashDriveAccessKey } from "@/lib/drive-access-key";
import { badRequest, conflict, created, forbidden, notFound, serverError, unauthorized } from "@/lib/api-response";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: Params) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();
    if (session.role !== "STUDENT") return forbidden("Only students can apply to a recruitment drive.");
    const { id } = await params;
    const drive = await prisma.recruitmentDrive.findUnique({ where: { id }, select: { status: true, opensAt: true, closesAt: true, behavioralQuestions: true, accessKeyHash: true } });
    if (!drive || drive.status !== "OPEN") return notFound("This recruitment drive is not accepting applications.");
    const now = new Date();
    if ((drive.opensAt && now < drive.opensAt) || (drive.closesAt && now > drive.closesAt)) return conflict("Applications are outside this drive's open period.");
    const parsed = driveApplicationSchema.safeParse(await req.json());
    if (!parsed.success) return badRequest("Validation failed", parsed.error.flatten().fieldErrors);
    const submittedHash = hashDriveAccessKey(parsed.data.accessKey);
    const expectedHash = Buffer.from(drive.accessKeyHash, "hex");
    if (submittedHash.length !== expectedHash.length || !timingSafeEqual(submittedHash, expectedHash)) return forbidden("That recruitment drive access key is incorrect.");
    const answers = parsed.data.behavioralAnswers;
    if (answers.length !== drive.behavioralQuestions.length || answers.some((answer) => !answer.trim())) {
      return badRequest("Please answer every behavioral question before applying.");
    }
    const existing = await prisma.driveApplication.findUnique({ where: { driveId_candidateId: { driveId: id, candidateId: session.userId } }, select: { id: true } });
    if (existing) return conflict("You have already applied to this recruitment drive.");
    const application = await prisma.driveApplication.create({ data: { driveId: id, candidateId: session.userId, behavioralAnswers: answers, cameraCheckPassed: parsed.data.cameraCheckPassed, proctoringEvents: parsed.data.proctoringEvents } });
    return created({ application });
  } catch (error) {
    console.error("[drive apply POST]", error);
    return serverError();
  }
}
