export interface GeoPoint {
  latitude: number;
  longitude: number;
}

export interface AnalysisRegion {
  center: GeoPoint;
  sizeMeters: 1000;
}

export type FishingIndexLevel = "高" | "较高" | "中" | "较低" | "低";

export interface CandidatePoint {
  id: string;
  title: string;
  location: GeoPoint;
  structure: string;
  evidence: string;
  evidenceType: "visible" | "inferred";
  score: number;
  level: FishingIndexLevel;
  summary: string;
}

export interface HealthResponse {
  status: "ok";
  service: "luwa-find-fish-api";
  timestamp: string;
}

export interface AnalyzeExampleRequest {
  region: AnalysisRegion;
}

export interface AnalyzeExampleResponse {
  analysisId: string;
  generatedAt: string;
  region: AnalysisRegion;
  candidates: CandidatePoint[];
  disclaimer: string;
}

export interface ApiErrorResponse {
  error: string;
}
