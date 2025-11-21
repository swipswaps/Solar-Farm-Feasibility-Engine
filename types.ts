export interface IrradianceDataPoint {
  month: string;
  kwh: number; // kWh/m2/day
}

export interface FinancialMetric {
  label: string;
  value: string | number;
  unit?: string;
}

export interface WeatherData {
  averageCloudCover: number; // 0-100 percentage
  averageTempCelsius: number;
  precipitationChance: number; // 0-100 percentage
  climateZone: string;
}

export interface LocationAnalysis {
  locationName: string;
  latitude: number;
  longitude: number;
  summary: string;
  terrainType: string;
  irradianceData: IrradianceDataPoint[];
  weatherData: WeatherData;
  suitabilityScore: number; // 0-100
  estimatedAnnualOutput: string; // e.g., "4.5 GWh"
  recommendations: string[];
  sources?: Array<{ uri: string; title: string }>;
}

export interface AppState {
  status: 'idle' | 'analyzing' | 'visualizing' | 'complete' | 'error';
  locationQuery: string;
  analysis: LocationAnalysis | null;
  generatedImage: string | null; // Base64 data URI
  error: string | null;
}

export interface FarmConfig {
  areaSqMeters: number;
  panelWattage: number; // e.g., 400W
  panelEfficiency: number; // e.g., 20%
  systemLosses: number; // e.g., 14% (cabling, inverter)
}