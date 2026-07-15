import { randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { createServer } from "node:http";
import type {
  AnalyzeExampleRequest,
  AnalyzeExampleResponse,
  AnalysisRegion,
  ApiErrorResponse,
  CandidatePoint,
  FishingIndexLevel,
  HealthResponse,
} from "@luwafindfish/contracts";

const MAX_BODY_BYTES = 64 * 1024;

function setCorsHeaders(response: ServerResponse): void {
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Access-Control-Allow-Headers", "Content-Type");
  response.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
}

function sendJson(
  response: ServerResponse,
  statusCode: number,
  body: HealthResponse | AnalyzeExampleResponse | ApiErrorResponse,
): void {
  setCorsHeaders(response);
  response.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(body));
}

async function readJson(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let receivedBytes = 0;

  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    receivedBytes += buffer.byteLength;
    if (receivedBytes > MAX_BODY_BYTES) {
      throw new Error("请求体过大");
    }
    chunks.push(buffer);
  }

  if (chunks.length === 0) {
    throw new Error("请求体不能为空");
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
  } catch {
    throw new Error("请求体必须是有效 JSON");
  }
}

function isFiniteCoordinate(value: unknown, minimum: number, maximum: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= minimum && value <= maximum;
}

function parseRegion(body: unknown): AnalysisRegion | undefined {
  if (typeof body !== "object" || body === null || !("region" in body)) {
    return undefined;
  }

  const region = (body as Partial<AnalyzeExampleRequest>).region;
  if (
    typeof region !== "object" ||
    region === null ||
    region.sizeMeters !== 1000 ||
    !isFiniteCoordinate(region.center?.latitude, -90, 90) ||
    !isFiniteCoordinate(region.center?.longitude, -180, 180)
  ) {
    return undefined;
  }

  return {
    center: {
      latitude: region.center.latitude,
      longitude: region.center.longitude,
    },
    sizeMeters: 1000,
  };
}

function levelFor(score: number): FishingIndexLevel {
  if (score >= 85) return "高";
  if (score >= 70) return "较高";
  if (score >= 50) return "中";
  if (score >= 30) return "较低";
  return "低";
}

function createExampleCandidates(region: AnalysisRegion): CandidatePoint[] {
  const { latitude, longitude } = region.center;
  const examples = [
    {
      id: "tributary-mouth",
      title: "支流汇入口外侧",
      latitudeOffset: 0.0018,
      longitudeOffset: -0.0015,
      structure: "支流汇入口",
      evidence: "示例地图结构显示支流与主河道相接，外侧边界值得进一步研判。",
      score: 82,
      summary: "可从汇入口外侧开始搜索；这是示例结果，请以现场水流、告示和岸边条件为准。",
    },
    {
      id: "outside-bend",
      title: "河道外弯岸线",
      latitudeOffset: -0.0012,
      longitudeOffset: 0.0019,
      structure: "河道外弯",
      evidence: "示例地图结构呈现连续弯曲岸线，外弯位置具有可见结构差异。",
      score: 74,
      summary: "沿外弯分段搜索并观察现场流态；地图结构不代表已经确认水深或鱼群。",
    },
    {
      id: "bridge-edge",
      title: "桥梁结构边缘",
      latitudeOffset: 0.0005,
      longitudeOffset: 0.0028,
      structure: "桥梁边缘",
      evidence: "示例地图结构可见桥梁跨越水面，桥体边缘可作为进一步观察位置。",
      score: 63,
      summary: "优先观察桥体边缘的可见结构变化；不得据此判断准入、安全或实际有鱼。",
    },
  ] as const;

  return examples.map((example) => ({
    id: example.id,
    title: example.title,
    location: {
      latitude: latitude + example.latitudeOffset,
      longitude: longitude + example.longitudeOffset,
    },
    structure: example.structure,
    evidence: example.evidence,
    evidenceType: "visible",
    score: example.score,
    level: levelFor(example.score),
    summary: example.summary,
  }));
}

export function createApp() {
  return createServer(async (request, response) => {
    if (request.method === "OPTIONS") {
      setCorsHeaders(response);
      response.writeHead(204);
      response.end();
      return;
    }

    const url = new URL(request.url ?? "/", "http://localhost");

    if (request.method === "GET" && url.pathname === "/health") {
      sendJson(response, 200, {
        status: "ok",
        service: "luwa-find-fish-api",
        timestamp: new Date().toISOString(),
      });
      return;
    }

    if (request.method === "POST" && url.pathname === "/api/analyses/example") {
      try {
        const region = parseRegion(await readJson(request));
        if (!region) {
          sendJson(response, 400, { error: "region 必须是合法的 1×1 公里分析区域" });
          return;
        }

        sendJson(response, 200, {
          analysisId: randomUUID(),
          generatedAt: new Date().toISOString(),
          region,
          candidates: createExampleCandidates(region),
          disclaimer: "候选点仅基于示例地图结构，不保证存在鱼群，也不判断垂钓准入、安全或岸边可达性。",
        });
      } catch (error) {
        sendJson(response, 400, {
          error: error instanceof Error ? error.message : "请求无法解析",
        });
      }
      return;
    }

    sendJson(response, 404, { error: "接口不存在" });
  });
}
