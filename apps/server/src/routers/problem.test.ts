import { describe, expect, it } from "vitest";
import { eq, inArray, sql } from "drizzle-orm";
import { db } from "../db/client.js";
import { contents, problemLists, problems, questions, userProgress } from "../db/schema.js";
import { appRouter } from "./index.js";

// ---------------------------------------------------------------------------
// problem.list / problem.facets 集成测试：MySQL 可用才跑（沿用 learn.test.ts 跳过模式）。
// 标签/知识点用 zz-test- 前缀避开真实数据，保证精确断言不受库内其他内容影响。
// ---------------------------------------------------------------------------

async function dbAvailable(): Promise<boolean> {
  try {
    await db.execute(sql`select 1`);
    return true;
  } catch {
    return false;
  }
}

const available = await dbAvailable();
const run = available ? describe : describe.skip;

const TEST_USER = 987_654_322;

const TEST_CONTENTS = [
  {
    id: "lc:zztest1",
    type: "problem" as const,
    title: "测试题-数组哈希",
    tags: ["zz-test-array", "zz-test-hash"],
    knowledgePoints: ["zz-test-kp-tp"],
    url: "/problems/zztest1",
    contentHash: "zz-test-hash-1",
  },
  {
    id: "lc:zztest2",
    type: "problem" as const,
    title: "测试题-二分",
    tags: ["zz-test-array"],
    knowledgePoints: ["zz-test-kp-bs"],
    url: "/problems/zztest2",
    contentHash: "zz-test-hash-2",
  },
  {
    id: "gpu:zztest1",
    type: "problem" as const,
    title: "测试题-GPU",
    tags: ["zz-test-gpu"],
    knowledgePoints: ["zz-test-kp-cuda"],
    url: "/problems/gpu-zztest1",
    contentHash: "zz-test-hash-3",
  },
  {
    id: "lc:zzstale",
    type: "problem" as const,
    title: "测试题-已失效",
    tags: ["zz-test-array"],
    knowledgePoints: ["zz-test-kp-tp"],
    url: "/problems/zzstale",
    contentHash: "zz-test-hash-4",
    status: "stale" as const,
  },
];

const TEST_PROBLEMS = [
  {
    id: "lc:zztest1",
    source: "leetcode" as const,
    number: 1,
    difficulty: "easy" as const,
    languages: [] as string[],
    judgeType: "internal" as const,
    testcases: [],
    externalUrl: "",
  },
  {
    id: "lc:zztest2",
    source: "leetcode" as const,
    number: 2,
    difficulty: "medium" as const,
    languages: [] as string[],
    judgeType: "none" as const,
    testcases: [],
    externalUrl: "",
  },
  {
    id: "gpu:zztest1",
    source: "leetgpu" as const,
    number: 3,
    difficulty: "hard" as const,
    languages: [] as string[],
    judgeType: "leetgpu-com" as const,
    testcases: [],
    externalUrl: "https://leetgpu.com/p/zztest1",
  },
  {
    id: "lc:zzstale",
    source: "leetcode" as const,
    number: 4,
    difficulty: "easy" as const,
    languages: [] as string[],
    judgeType: "internal" as const,
    testcases: [],
    externalUrl: "",
  },
];

const ALL_CONTENT_IDS = TEST_CONTENTS.map((c) => c.id);

async function seed() {
  await db.delete(problems).where(inArray(problems.id, ALL_CONTENT_IDS));
  await db.delete(contents).where(inArray(contents.id, ALL_CONTENT_IDS));
  await db.delete(userProgress).where(eq(userProgress.userId, TEST_USER));
  await db.insert(contents).values(TEST_CONTENTS);
  await db.insert(problems).values(TEST_PROBLEMS);
  await db
    .insert(userProgress)
    .values({ userId: TEST_USER, contentId: "lc:zztest1", status: "ac" });
}

async function cleanup() {
  await db.delete(problems).where(inArray(problems.id, ALL_CONTENT_IDS));
  await db.delete(contents).where(inArray(contents.id, ALL_CONTENT_IDS));
  await db.delete(userProgress).where(eq(userProgress.userId, TEST_USER));
}

run("problem router（集成）", () => {
  const caller = appRouter.createCaller({ userId: TEST_USER });

  it("list：tag/knowledgePoint/judgeType 筛选与 stale 排除", async () => {
    await seed();
    try {
      const byTag = await caller.problem.list({ source: "leetcode", tag: "zz-test-array", page: 1, pageSize: 50 });
      expect(byTag.total).toBe(2);
      expect(byTag.items.map((i) => i.id).sort()).toEqual(["lc:zztest1", "lc:zztest2"]);

      const byKp = await caller.problem.list({
        source: "leetcode",
        knowledgePoint: "zz-test-kp-bs",
        page: 1,
        pageSize: 50,
      });
      expect(byKp.total).toBe(1);
      expect(byKp.items[0].id).toBe("lc:zztest2");

      const byJudge = await caller.problem.list({
        source: "leetcode",
        tag: "zz-test-array",
        judgeType: "internal",
        page: 1,
        pageSize: 50,
      });
      expect(byJudge.total).toBe(1);
      expect(byJudge.items[0].id).toBe("lc:zztest1");

      const solved = await caller.problem.list({
        source: "leetcode",
        tag: "zz-test-array",
        solved: true,
        page: 1,
        pageSize: 50,
      });
      expect(solved.total).toBe(1);
      expect(solved.items[0].id).toBe("lc:zztest1");
      expect(solved.items[0].ac).toBe(true);

      // progress=skipped 筛选：标记后命中且不计 AC
      expect(
        (await caller.problem.list({ source: "leetcode", tag: "zz-test-array", progress: "skipped", page: 1, pageSize: 50 })).total,
      ).toBe(0);
      await caller.progress.mark({ contentId: "lc:zztest2", status: "skipped" });
      const bySkipped = await caller.problem.list({
        source: "leetcode",
        tag: "zz-test-array",
        progress: "skipped",
        page: 1,
        pageSize: 50,
      });
      expect(bySkipped.total).toBe(1);
      expect(bySkipped.items[0].id).toBe("lc:zztest2");
      expect(bySkipped.items[0].ac).toBe(false);

      // progress=todo 筛选：待写（学习过还没写代码）命中且不计 AC
      expect(
        (await caller.problem.list({ source: "leetcode", tag: "zz-test-array", progress: "todo", page: 1, pageSize: 50 })).total,
      ).toBe(0);
      await caller.progress.mark({ contentId: "lc:zztest2", status: "todo" });
      const byTodo = await caller.problem.list({
        source: "leetcode",
        tag: "zz-test-array",
        progress: "todo",
        page: 1,
        pageSize: 50,
      });
      expect(byTodo.total).toBe(1);
      expect(byTodo.items[0].id).toBe("lc:zztest2");
      expect(byTodo.items[0].ac).toBe(false);
    } finally {
      await cleanup();
    }
  });

  it("facets：按分区枚举标签/知识点并计数，stale 排除", async () => {
    await seed();
    try {
      const leetcode = await caller.problem.facets({ source: "leetcode" });
      const arrayTag = leetcode.tags.find((t) => t.value === "zz-test-array");
      expect(arrayTag?.count).toBe(2);
      expect(leetcode.tags.some((t) => t.value === "zz-test-gpu")).toBe(false);
      expect(leetcode.knowledgePoints.find((k) => k.value === "zz-test-kp-tp")?.count).toBe(1);

      const all = await caller.problem.facets({});
      expect(all.tags.find((t) => t.value === "zz-test-gpu")?.count).toBe(1);
      expect(all.knowledgePoints.find((k) => k.value === "zz-test-kp-cuda")?.count).toBe(1);
    } finally {
      await cleanup();
    }
  });

  it("interview：只返回面试题库（questions.source = LeetCode N → lc:NNNN）对应的题", async () => {
    // 9990/9991 远离真实题号段（leetcode ≤ 4xxx，contest 9xxxx），避免撞库内数据
    const IV_ID = "lc:9990";
    const Q_KEY = "zz-test:interview";
    await db.delete(questions).where(eq(questions.sourceKey, Q_KEY));
    await db.delete(problems).where(eq(problems.id, IV_ID));
    await db.delete(contents).where(eq(contents.id, IV_ID));
    await seed();
    try {
      await db.insert(contents).values({
        id: IV_ID,
        type: "problem" as const,
        title: "测试题-面试过滤",
        tags: ["zz-test-array"],
        knowledgePoints: [],
        url: "/problems/9990",
        contentHash: "zz-test-hash-iv",
      });
      await db.insert(problems).values({
        id: IV_ID,
        source: "leetcode" as const,
        number: 9990,
        difficulty: "easy" as const,
        languages: [],
        judgeType: "internal" as const,
        testcases: [],
        externalUrl: "",
      });
      // 共享面试题：source 解析出 lc:9990；另插一道无对应题的（9991）不影响结果
      await db.insert(questions).values([
        {
          category: "leetcode" as const,
          title: "9990. 测试面试题",
          content: "内容",
          difficulty: "easy" as const,
          tags: "zz-test-array",
          followUps: [],
          keyPoints: "",
          source: "LeetCode 9990",
          sourceKey: Q_KEY,
        },
        {
          category: "leetcode" as const,
          title: "9991. 无对应题的面试题",
          content: "内容",
          difficulty: "easy" as const,
          tags: "",
          followUps: [],
          keyPoints: "",
          source: "LeetCode 9991",
          sourceKey: `${Q_KEY}-missing`,
        },
      ]);

      // interview + tag：zz-test 题中只命中 lc:9990（lc:zztest1/2 的 id 不匹配 lc:NNNN）
      const list = await caller.problem.list({
        source: "leetcode",
        tag: "zz-test-array",
        interview: true,
        page: 1,
        pageSize: 50,
      });
      expect(list.total).toBe(1);
      expect(list.items[0].id).toBe(IV_ID);

      // 不传 interview 时同标签共 3 条（lc:zztest1/2 + lc:9990 自身也带该标签），确认过滤确实收窄
      const all = await caller.problem.list({
        source: "leetcode",
        tag: "zz-test-array",
        page: 1,
        pageSize: 50,
      });
      expect(all.total).toBe(3);

      // facets 同样只统计子集
      const facets = await caller.problem.facets({ source: "leetcode", interview: true });
      expect(facets.tags.find((t) => t.value === "zz-test-array")?.count).toBe(1);
    } finally {
      await db.delete(questions).where(eq(questions.sourceKey, Q_KEY));
      await db.delete(questions).where(eq(questions.sourceKey, `${Q_KEY}-missing`));
      await db.delete(problems).where(eq(problems.id, IV_ID));
      await db.delete(contents).where(eq(contents.id, IV_ID));
      await cleanup();
    }
  });
  it("题单与周赛：lists/getList 成员有序 + contestSessions/contestProblems 聚合", async () => {
    await seed();
    const CONTEST_IDS = ["lc:contest:998877q1", "lc:contest:998877q2", "lc:contest:998878q1"];
    // 先清残留（历史失败运行可能留下半截数据，insert 在 try 外无 finally 兜底）
    await db.delete(problems).where(inArray(problems.id, CONTEST_IDS));
    await db.delete(contents).where(inArray(contents.id, CONTEST_IDS));
    await db.delete(problemLists).where(eq(problemLists.id, "lc:list:zz-problem"));
    await db.insert(contents).values(
      CONTEST_IDS.map((id, i) => ({
        id,
        type: "problem" as const,
        title: `测试-周赛题${i + 1}`,
        tags: [],
        knowledgePoints: [],
        url: `/problems/contest/${id}`,
        contentHash: `zz-contest-${i}`,
      })),
    );
    await db.insert(problems).values(
      CONTEST_IDS.map((id, i) => ({
        id,
        source: "contest" as const,
        number: 90000 + i,
        difficulty: "medium" as const,
        languages: [],
        judgeType: "none" as const,
        testcases: [],
        externalUrl: "",
      })),
    );
    await db.insert(problemLists).values({
      id: "lc:list:zz-problem",
      title: "测试题单",
      url: "/problems/lists/zz-test",
      // 乱序引用 seed 题 + 一个无元数据的 ID（验证顺序保持与缺失剔除）
      problemIds: ["lc:zztest2", "lc:zztest1", "lc:zzmissing"],
      contentHash: "zz-list-1",
    });
    try {
      const lists = await caller.problem.lists();
      const mine = lists.find((l) => l.slug === "zz-problem");
      expect(mine?.problemCount).toBe(3);

      const detail = await caller.problem.getList({ slug: "zz-problem" });
      expect(detail.list.title).toBe("测试题单");
      expect(detail.items.map((i) => i.id)).toEqual(["lc:zztest2", "lc:zztest1"]);
      // AC 联动：seed 已标记 zztest1，zztest2 未标记
      expect(detail.items.find((i) => i.id === "lc:zztest1")?.ac).toBe(true);
      expect(detail.items.find((i) => i.id === "lc:zztest2")?.ac).toBe(false);

      // 标记 zztest2 后 getList 反映
      await caller.progress.mark({ contentId: "lc:zztest2", status: "ac" });
      const after = await caller.problem.getList({ slug: "zz-problem" });
      expect(after.items.find((i) => i.id === "lc:zztest2")?.ac).toBe(true);

      // 周赛场次聚合（新 → 旧）
      const sessions = await caller.problem.contestSessions();
      const iNew = sessions.findIndex((s) => s.session === 998878);
      const iOld = sessions.findIndex((s) => s.session === 998877);
      expect(iNew).toBeGreaterThanOrEqual(0);
      expect(iOld).toBeGreaterThan(iNew);
      expect(sessions.find((s) => s.session === 998877)?.problemCount).toBe(2);

      // 单场题目按 Q 序
      const c = await caller.problem.contestProblems({ session: 998877 });
      expect(c.items.map((i) => i.id)).toEqual(["lc:contest:998877q1", "lc:contest:998877q2"]);
      // 无该场次 → 空
      expect((await caller.problem.contestProblems({ session: 998876 })).items).toHaveLength(0);
    } finally {
      await db.delete(problemLists).where(eq(problemLists.id, "lc:list:zz-problem"));
      await db.delete(problems).where(inArray(problems.id, CONTEST_IDS));
      await db.delete(contents).where(inArray(contents.id, CONTEST_IDS));
      await cleanup();
    }
  });
});
