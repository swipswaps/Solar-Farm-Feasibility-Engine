import { GoogleGenAI, Type } from "@google/genai";
import { LocationAnalysis, IrradianceDataPoint } from "../types";

// Ensure API Key is available
const apiKey = process.env.API_KEY;
if (!apiKey) {
  console.error("API_KEY is missing from environment variables.");
}

const ai = new GoogleGenAI({ apiKey: apiKey || "" });

/**
 * Phase 1: Analyze text and data using Maps Grounding + Google Search (for weather) + JSON formatting.
 */
export const analyzeLocationSolarPotential = async (locationQuery: string): Promise<LocationAnalysis> => {
  try {
    // Step 1: Get Grounded Info (Maps + Search)
    // We use search to get specific climate data that maps might miss.
    const searchModel = "gemini-2.5-flash";
    const searchResponse = await ai.models.generateContent({
      model: searchModel,
      contents: `Provide a detailed assessment for a solar farm installation at: ${locationQuery}. 
      Include latitude, longitude, terrain analysis.
      CRITICAL: Research the local climate. Provide specific numbers for:
      1. Average annual cloud cover percentage.
      2. Average daytime temperature (Celsius).
      3. General precipitation patterns.`,
      config: {
        tools: [{ googleMaps: {} }, { googleSearch: {} }],
      },
    });

    const groundedText = searchResponse.text;
    const sources = searchResponse.candidates?.[0]?.groundingMetadata?.groundingChunks
      ?.filter((c: any) => c.web?.uri || c.maps?.uri)
      .map((c: any) => ({
        uri: c.web?.uri || c.maps?.uri,
        title: c.web?.title || c.maps?.title || "Source",
      })) || [];

    // Step 2: Extract/Generate Structured Data based on the grounded knowledge
    const dataModel = "gemini-2.5-flash";
    const dataResponse = await ai.models.generateContent({
      model: dataModel,
      contents: `Based on this description of a location: "${groundedText}", generate a JSON object for a solar farm dashboard.
      
      The JSON must strictly follow this structure:
      {
        "locationName": "string (formatted name)",
        "latitude": number,
        "longitude": number,
        "summary": "string (1-2 sentences executive summary)",
        "terrainType": "string (e.g., Desert, Rolling Hills)",
        "suitabilityScore": number (0-100 integer),
        "estimatedAnnualOutput": "string (e.g. '12.5 GWh' - purely estimated)",
        "irradianceData": [
          {"month": "Jan", "kwh": number (kWh/m2/day)},
          ... (for all 12 months)
        ],
        "weatherData": {
          "averageCloudCover": number (0-100),
          "averageTempCelsius": number,
          "precipitationChance": number (0-100 annual avg),
          "climateZone": "string"
        },
        "recommendations": ["string", "string", "string"]
      }`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            locationName: { type: Type.STRING },
            latitude: { type: Type.NUMBER },
            longitude: { type: Type.NUMBER },
            summary: { type: Type.STRING },
            terrainType: { type: Type.STRING },
            suitabilityScore: { type: Type.INTEGER },
            estimatedAnnualOutput: { type: Type.STRING },
            irradianceData: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  month: { type: Type.STRING },
                  kwh: { type: Type.NUMBER },
                },
              },
            },
            weatherData: {
              type: Type.OBJECT,
              properties: {
                averageCloudCover: { type: Type.NUMBER },
                averageTempCelsius: { type: Type.NUMBER },
                precipitationChance: { type: Type.NUMBER },
                climateZone: { type: Type.STRING },
              }
            },
            recommendations: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
        },
      },
    });

    const rawData = JSON.parse(dataResponse.text || "{}");
    
    // Apply defaults to prevent "undefined" errors if the model misses fields
    const data = {
        locationName: rawData.locationName || "Unknown Location",
        latitude: rawData.latitude ?? 0,
        longitude: rawData.longitude ?? 0,
        summary: rawData.summary || "No summary available.",
        terrainType: rawData.terrainType || "Unknown",
        suitabilityScore: rawData.suitabilityScore ?? 0,
        estimatedAnnualOutput: rawData.estimatedAnnualOutput || "0 GWh",
        irradianceData: rawData.irradianceData || [],
        weatherData: {
            averageCloudCover: rawData.weatherData?.averageCloudCover ?? 0,
            averageTempCelsius: rawData.weatherData?.averageTempCelsius ?? 20,
            precipitationChance: rawData.weatherData?.precipitationChance ?? 0,
            climateZone: rawData.weatherData?.climateZone || "Unknown"
        },
        recommendations: rawData.recommendations || []
    };

    return {
      ...data,
      sources,
    };

  } catch (error) {
    console.error("Analysis failed", error);
    throw new Error("Failed to analyze location. Please try again.");
  }
};

/**
 * Phase 2: Generate a Visual Simulation (Satellite view with Heatmap/Panels)
 */
export const generateSolarVisual = async (analysis: LocationAnalysis): Promise<string> => {
  try {
    const prompt = `Satellite view of a large plot of land at ${analysis.locationName} (${analysis.latitude}, ${analysis.longitude}). 
    The terrain is ${analysis.terrainType}.
    High resolution, photorealistic, aerial view, top-down map style.
    The image should look like raw satellite data suitable for planning.
    Do not add labels or UI overlays.`;

    // Use gemini-2.5-flash-image to ensure availability and avoid 403 Permission Denied
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-image",
      contents: {
        parts: [{ text: prompt }],
      },
      config: {
        imageConfig: {
          aspectRatio: "16:9",
          // imageSize is NOT supported by gemini-2.5-flash-image
        }
      }
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
      }
    }
    throw new Error("No image data received.");
  } catch (error) {
    console.error("Image generation failed", error);
    // Return a fallback image if generation fails so the app doesn't break
    return "https://picsum.photos/seed/solar/800/450";
  }
};