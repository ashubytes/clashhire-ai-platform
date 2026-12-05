import { test, expect } from "@playwright/test";

const studentEmail = process.env.E2E_STUDENT_EMAIL ?? "student@example.test";
const studentPassword = process.env.E2E_STUDENT_PASSWORD;

test("register form creates a new student account", async ({ page }) => {
  const email = `e2e-${Date.now()}@example.test`;
  await page.goto("/register");
  await page.getByLabel("Full name").fill("E2E Candidate");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("E2e-Strong-Password-2026");
  await page.getByRole("button", { name: /create account/i }).click();
  await expect(page).toHaveURL(/dashboard/);
});

test("login form accepts a seeded student", async ({ page }) => {
  test.skip(!studentPassword, "Set E2E_STUDENT_PASSWORD to the seeded student's password.");
  await page.goto("/login");
  await page.getByLabel("Email address").fill(studentEmail);
  await page.getByLabel("Password", { exact: true }).fill(studentPassword!);
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page).toHaveURL(/dashboard/);
});

test("student can apply to a published role", async ({ request }) => {
  test.skip(!studentPassword, "Set E2E_STUDENT_PASSWORD to the seeded student's password.");
  const login = await request.post("/api/auth/login", { data: { email: studentEmail, password: studentPassword } });
  expect(login.ok()).toBeTruthy();
  const jobsResponse = await request.get("/api/jobs");
  const jobs = (await jobsResponse.json()).data.jobs as { id: string }[];
  test.skip(!jobs.length, "Seed at least one published job before running E2E tests.");
  const response = await request.post("/api/applications", { data: { jobId: jobs[0].id, coverNote: "Playwright application flow." } });
  expect([201, 409]).toContain(response.status());
});

test("student can create a room and submit a solution", async ({ request }) => {
  test.skip(!studentPassword, "Set E2E_STUDENT_PASSWORD to the seeded student's password.");
  const login = await request.post("/api/auth/login", { data: { email: studentEmail, password: studentPassword } });
  expect(login.ok()).toBeTruthy();
  const roomResponse = await request.post("/api/rooms", { data: { language: "javascript", difficulty: "easy", durationMinutes: 15, mode: "STUDENT_VS_AI" } });
  expect(roomResponse.status()).toBe(201);
  const room = (await roomResponse.json()).data.room as { id: string };
  const roomDataResponse = await request.get(`/api/rooms/${room.id}`);
  expect(roomDataResponse.ok()).toBeTruthy();
  const match = (await roomDataResponse.json()).data.room.matches[0] as { id: string };
  const submit = await request.post(`/api/matches/${match.id}/submit`, { data: { language: "javascript", code: "function twoSum(nums, target) { return [0, 1]; }" } });
  if (process.env.JUDGE0_BASE_URL) {
    expect(submit.status()).toBe(201);
  } else {
    expect(submit.status()).toBe(400);
  }
});
