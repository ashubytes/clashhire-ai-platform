import { prisma } from "@/lib/prisma";

function computeStreakDays(dates: Date[]): number {
  if (dates.length === 0) return 0;
  const dayKeys = new Set(
    dates.map((d) => {
      const copy = new Date(d);
      copy.setHours(0, 0, 0, 0);
      return copy.getTime();
    })
  );

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let cursor = today.getTime();

  // Allow streak to start today or yesterday
  if (!dayKeys.has(cursor)) {
    cursor -= 86400000;
    if (!dayKeys.has(cursor)) return 0;
  }

  let streak = 0;
  while (dayKeys.has(cursor)) {
    streak += 1;
    cursor -= 86400000;
  }
  return streak;
}

function buildWeeklyActivity(dates: Date[]): { label: string; count: number; isToday: boolean }[] {
  const labels = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const countsByDay = new Map<number, number>();
  for (const d of dates) {
    const copy = new Date(d);
    copy.setHours(0, 0, 0, 0);
    const key = copy.getTime();
    countsByDay.set(key, (countsByDay.get(key) ?? 0) + 1);
  }

  const days: { label: string; count: number; isToday: boolean }[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(today.getTime() - offset * 86400000);
    days.push({
      label: labels[d.getDay()],
      count: countsByDay.get(d.getTime()) ?? 0,
      isToday: offset === 0,
    });
  }
  return days;
}

export async function getStudentDashboardData(userId: string) {
  const [
    user,
    applications,
    driveApplications,
    matchResults,
    practiceSubmissions,
    interviewSessions,
    resumeAnalyses,
    quizSubmissions,
  ] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, role: true, bio: true, skills: true },
    }),
    prisma.application.findMany({
      where: { candidateId: userId },
      include: {
        job: { include: { company: { select: { name: true } } } },
      },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    prisma.driveApplication.findMany({
      where: { candidateId: userId },
      include: {
        drive: { include: { company: { select: { name: true } } } },
      },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    prisma.matchResult.findMany({
      where: { userId },
      include: {
        match: {
          include: {
            room: { select: { difficulty: true, language: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.practiceSubmission.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        problemSlug: true,
        language: true,
        status: true,
        testsPassed: true,
        testsTotal: true,
        score: true,
        createdAt: true,
      },
    }),
    prisma.interviewSession.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        type: true,
        level: true,
        role: true,
        status: true,
        score: true,
        createdAt: true,
      },
    }),
    prisma.resumeAnalysis.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        fileName: true,
        targetJobTitle: true,
        atsScore: true,
        matchedSkills: true,
        createdAt: true,
      },
    }),
    prisma.quizSubmission.findMany({
      where: { candidateId: userId },
      include: {
        quiz: { select: { title: true, company: { select: { name: true } } } },
      },
      orderBy: { submittedAt: "desc" },
      take: 10,
    }),
  ]);

  const clashesWon = matchResults.filter((r) => r.isWinner).length;
  const codingScores = [
    ...matchResults.map((r) => r.score),
    ...practiceSubmissions.map((p) => p.score),
  ];
  const avgCodingScore =
    codingScores.length > 0
      ? Math.round(codingScores.reduce((sum, s) => sum + s, 0) / codingScores.length)
      : null;

  const scoredInterviews = interviewSessions.filter((s) => typeof s.score === "number");
  const avgInterviewScore =
    scoredInterviews.length > 0
      ? Math.round(
          scoredInterviews.reduce((sum, s) => sum + (s.score ?? 0), 0) / scoredInterviews.length
        )
      : null;

  const latestAtsScore = resumeAnalyses[0]?.atsScore ?? null;

  const activityDates: Date[] = [
    ...matchResults.map((r) => r.submittedAt ?? r.createdAt),
    ...practiceSubmissions.map((p) => p.createdAt),
    ...interviewSessions.map((i) => i.createdAt),
    ...resumeAnalyses.map((r) => r.createdAt),
    ...quizSubmissions.map((q) => q.submittedAt),
    ...applications.map((a) => a.createdAt),
  ];

  const streakDays = computeStreakDays(activityDates);
  const weeklyActivity = buildWeeklyActivity(activityDates);

  const detectedSkills = Array.from(
    new Set([
      ...(user?.skills ?? []),
      ...(resumeAnalyses[0]?.matchedSkills ?? []),
    ])
  ).slice(0, 12);

  return {
    user: user ?? { id: userId, name: "Student", email: "", role: "STUDENT", bio: null, skills: [] },
    stats: {
      practiceSessions: practiceSubmissions.length + interviewSessions.length,
      practiceSubmissionsCount: practiceSubmissions.length,
      interviewsCount: interviewSessions.length,
      avgCodingScore,
      avgInterviewScore,
      latestAtsScore,
      clashesPlayed: matchResults.length,
      clashesWon,
      applicationsCount: applications.length + driveApplications.length,
      quizzesCompleted: quizSubmissions.length,
      streakDays,
    },
    weeklyActivity,
    detectedSkills,
    recentApplications: applications.slice(0, 5),
    recentMatches: matchResults.slice(0, 5).map((r) => ({
      id: r.id,
      score: r.score,
      isWinner: r.isWinner,
      testsPassed: r.testsPassed,
      testsTotal: r.testsTotal,
      problemSlug: r.match.problemSlug,
      difficulty: r.match.room.difficulty,
      language: r.match.room.language,
      submittedAt: r.submittedAt ?? r.createdAt,
    })),
    recentResumes: resumeAnalyses.slice(0, 5),
    recentInterviews: interviewSessions.slice(0, 5),
    recentQuizzes: quizSubmissions.slice(0, 5),
  };
}
