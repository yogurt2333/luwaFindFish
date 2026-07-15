interface GeoPoint {
  latitude: number;
  longitude: number;
}

interface CandidatePoint {
  id: string;
  title: string;
  location: GeoPoint;
  structure: string;
  evidence: string;
  evidenceType: "visible" | "inferred";
  score: number;
  level: "高" | "较高" | "中" | "较低" | "低";
  summary: string;
}

interface AnalyzeExampleResponse {
  generatedAt: string;
  candidates: CandidatePoint[];
  disclaimer: string;
}

interface CandidateView extends CandidatePoint {
  markerId: number;
}

interface MapMarker {
  id: number;
  iconPath: string;
  latitude: number;
  longitude: number;
  width: number;
  height: number;
  callout: {
    content: string;
    display: "ALWAYS";
    borderRadius: number;
    padding: number;
  };
}

const EXAMPLE_CENTER: GeoPoint = {
  latitude: 31.2304,
  longitude: 121.4737,
};

Page({
  data: {
    apiBaseUrl: "http://127.0.0.1:3000",
    serviceStatus: "尚未检查",
    serviceHealthy: false,
    regionSelected: false,
    analyzing: false,
    mapCenter: EXAMPLE_CENTER,
    markers: [] as MapMarker[],
    candidates: [] as CandidateView[],
    selectedCandidate: null as CandidateView | null,
    disclaimer: "",
    generatedAt: "",
  },

  checkHealth(): void {
    this.setData({ serviceStatus: "检查中…", serviceHealthy: false });
    wx.request<{ status: string }>({
      url: `${this.data.apiBaseUrl}/health`,
      method: "GET",
      success: (response) => {
        const healthy = response.statusCode === 200 && response.data.status === "ok";
        this.setData({
          serviceHealthy: healthy,
          serviceStatus: healthy ? "后端服务正常" : "后端响应异常",
        });
      },
      fail: () => {
        this.setData({ serviceHealthy: false, serviceStatus: "无法连接后端" });
      },
    });
  },

  selectExampleRegion(): void {
    this.setData({
      regionSelected: true,
      mapCenter: EXAMPLE_CENTER,
      markers: [],
      candidates: [],
      selectedCandidate: null,
      disclaimer: "",
      generatedAt: "",
    });
    wx.showToast({ title: "已选择 1×1 公里示例区域", icon: "none" });
  },

  analyze(): void {
    if (!this.data.regionSelected || this.data.analyzing) {
      wx.showToast({ title: "请先选择示例区域", icon: "none" });
      return;
    }

    this.setData({ analyzing: true, selectedCandidate: null });
    wx.showLoading({ title: "识别水域结构" });

    wx.request<AnalyzeExampleResponse>({
      url: `${this.data.apiBaseUrl}/api/analyses/example`,
      method: "POST",
      header: { "Content-Type": "application/json" },
      data: {
        region: {
          center: this.data.mapCenter,
          sizeMeters: 1000,
        },
      },
      success: (response) => {
        if (response.statusCode !== 200 || !Array.isArray(response.data.candidates)) {
          wx.showToast({ title: "分析失败，请稍后重试", icon: "none" });
          return;
        }

        const candidates = response.data.candidates.map((candidate, index) => ({
          ...candidate,
          markerId: index + 1,
        }));
        const markers = candidates.map((candidate) => ({
          id: candidate.markerId,
          iconPath: "/assets/marker.png",
          latitude: candidate.location.latitude,
          longitude: candidate.location.longitude,
          width: 28,
          height: 28,
          callout: {
            content: `${candidate.markerId}. ${candidate.title}`,
            display: "ALWAYS" as const,
            borderRadius: 6,
            padding: 6,
          },
        }));

        this.setData({
          candidates,
          markers,
          selectedCandidate: candidates[0] ?? null,
          disclaimer: response.data.disclaimer,
          generatedAt: new Date(response.data.generatedAt).toLocaleString(),
        });
      },
      fail: () => {
        wx.showToast({ title: "无法连接后端", icon: "none" });
      },
      complete: () => {
        wx.hideLoading();
        this.setData({ analyzing: false });
      },
    });
  },

  onMarkerTap(event: { detail: { markerId: number } }): void {
    const candidate = this.data.candidates.find((item) => item.markerId === event.detail.markerId);
    if (candidate) {
      this.setData({ selectedCandidate: candidate });
    }
  },

  onCandidateTap(event: WechatMiniprogram.TouchEvent): void {
    const id = String(event.currentTarget.dataset.id ?? "");
    const candidate = this.data.candidates.find((item) => item.id === id);
    if (candidate) {
      this.setData({ selectedCandidate: candidate });
    }
  },
});
