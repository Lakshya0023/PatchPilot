import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildGroqRequest,
  fitFilesToBudget,
  getAiReviewStatus,
  GROQ_BATCH_CHAR_BUDGET,
  resolveAiProvider,
  runAiCodeReview,
} from "@/lib/scanner/ai-review";

const CONTEXT = { projectName: "demo", repository: null };

function groqReply(findings: unknown[]) {
  return new Response(
    JSON.stringify({
      choices: [
        {
          finish_reason: "stop",
          message: { content: JSON.stringify({ summary: "Reviewed.", findings }) },
        },
      ],
    }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
}

const SQLI = {
  title: "SQL injection in user lookup",
  file: "server.js",
  line_start: 3,
  line_end: 3,
  cwe_id: "CWE-89",
  severity: "critical",
  cvss_vector: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H",
  confidence: "high",
  description: "User input is concatenated into SQL.",
  attack_scenario: "Send id=1 OR 1=1.",
  remediation: "Use parameterised queries.",
};

describe("AI provider selection", () => {
  beforeEach(() => {
    vi.stubEnv("AI_PROVIDER", "");
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.stubEnv("ANTHROPIC_AUTH_TOKEN", "");
    vi.stubEnv("GROQ_API_KEY", "");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("uses Groq when only a Groq key is set", () => {
    vi.stubEnv("GROQ_API_KEY", "gsk_test");
    expect(resolveAiProvider()).toBe("groq");
  });

  it("falls back to local Ollama with no keys", () => {
    expect(resolveAiProvider()).toBe("ollama");
  });

  it("honours AI_PROVIDER=groq and reports a missing key", async () => {
    vi.stubEnv("AI_PROVIDER", "groq");
    const status = await getAiReviewStatus();
    expect(status.ready).toBe(false);
    expect(status.message).toMatch(/GROQ_API_KEY/);
  });

  it("is ready with a key and shows the model", async () => {
    vi.stubEnv("GROQ_API_KEY", "gsk_test");
    vi.stubEnv("GROQ_MODEL", "openai/gpt-oss-120b");
    const status = await getAiReviewStatus();
    expect(status).toMatchObject({ ready: true, provider: "groq", model: "groq/openai/gpt-oss-120b" });
  });
});

describe("Groq request body", () => {
  const files = [{ path: "a.js", content: "eval(input)" }];

  it("uses strict JSON schema, low reasoning effort and a small answer budget on gpt-oss", () => {
    const body = buildGroqRequest("openai/gpt-oss-120b", files, CONTEXT, []);
    expect(body).toMatchObject({
      model: "openai/gpt-oss-120b",
      temperature: 0,
      reasoning_effort: "low",
      include_reasoning: false,
      response_format: { type: "json_schema", json_schema: { name: "security_review", strict: true } },
    });
    expect(body.max_completion_tokens).toBeLessThanOrEqual(3000);
    const schema = JSON.stringify(body.response_format);
    expect(schema).not.toContain("$schema");
    expect(schema).not.toContain("maximum");
    expect(schema).toContain('"additionalProperties":false');
  });

  it("falls back to JSON mode on models without strict schemas", () => {
    const body = buildGroqRequest("llama-3.3-70b-versatile", files, CONTEXT, []);
    expect(body.response_format).toEqual({ type: "json_object" });
    expect(body).not.toHaveProperty("reasoning_effort");
  });
});

describe("fitFilesToBudget", () => {
  it("leaves small files alone", () => {
    const files = [{ path: "a.js", content: "one\ntwo" }];
    expect(fitFilesToBudget(files, GROQ_BATCH_CHAR_BUDGET)).toEqual({ files, notes: [] });
  });

  it("cuts big files at a line boundary and says so", () => {
    const content = Array.from({ length: 2000 }, (_, i) => `const line${i} = ${i};`).join("\n");
    const { files, notes } = fitFilesToBudget([{ path: "big.js", content }], GROQ_BATCH_CHAR_BUDGET);
    expect(files[0].content.length).toBeLessThan(GROQ_BATCH_CHAR_BUDGET);
    expect(content.startsWith(files[0].content)).toBe(true);
    expect(notes[0]).toMatch(/Only the first \d+ of 2000 lines of big\.js/);
  });
});

describe("runAiCodeReview with Groq", () => {
  beforeEach(() => {
    vi.stubEnv("AI_PROVIDER", "groq");
    vi.stubEnv("GROQ_API_KEY", "gsk_test");
    vi.stubEnv("GROQ_MODEL", "openai/gpt-oss-120b");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("sends the key to Groq and turns the reply into findings", async () => {
    const fetchMock = vi.fn(async () => groqReply([SQLI]));
    vi.stubGlobal("fetch", fetchMock);
    const code = 'const id = req.query.id;\n\ndb.query("SELECT * FROM users WHERE id = " + id);\n';
    const result = await runAiCodeReview([{ path: "server.js", content: code }], CONTEXT, []);

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer gsk_test");
    expect(result.findings).toHaveLength(1);
    expect(result.findings[0]).toMatchObject({
      cwe_id: "CWE-89",
      cvss_score: 9.8,
      affected_component: "server.js:L3",
    });
    expect(result.findings[0].description).toContain("groq/openai/gpt-oss-120b");
  });

  it("keeps earlier results and explains when the free limit runs out mid-scan", async () => {
    let call = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        call += 1;
        if (call === 1) return groqReply([SQLI]);
        return new Response("{}", { status: 429, headers: { "retry-after": "900" } });
      })
    );
    // three files, each big enough to need its own batch
    const filler = "x".repeat(GROQ_BATCH_CHAR_BUDGET - 1000);
    const code = `a\nb\ndb.query("SELECT " + id)\n${filler}`;
    const files = ["server.js", "b.js", "c.js"].map((path) => ({ path, content: code }));
    const result = await runAiCodeReview(files, CONTEXT, []);

    expect(result.batches).toBe(3);
    expect(result.findings).toHaveLength(1);
    expect(result.notes.join(" ")).toMatch(/free AI limit has been reached.*1 of 3 file batches/);
  });

  it("reports a rejected key as a configuration problem", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 401 })));
    await expect(
      runAiCodeReview([{ path: "a.js", content: "x" }], CONTEXT, [])
    ).rejects.toThrow(/Groq rejected the API key/);
  });
});
