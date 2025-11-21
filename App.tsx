import React, { useState, useCallback, useEffect, useRef } from 'react';
import { 
  Search, 
  Sun, 
  MapPin, 
  BarChart3, 
  Cpu, 
  CheckCircle2, 
  AlertTriangle,
  Loader2,
  Globe,
  CloudSun,
  ThermometerSun,
  Droplets,
  Zap,
  MousePointerClick,
  Settings2
} from 'lucide-react';
import { analyzeLocationSolarPotential, generateSolarVisual } from './services/geminiService';
import { AppState, LocationAnalysis, FarmConfig } from './types';
import { IrradianceChart, OutputChart } from './components/Charts';

const App: React.FC = () => {
  const [state, setState] = useState<AppState>({
    status: 'idle',
    locationQuery: '',
    analysis: null,
    generatedImage: null,
    error: null,
  });

  // Farm Configuration State
  const [config, setConfig] = useState<FarmConfig>({
    areaSqMeters: 5000, // Default 5000m2
    panelWattage: 400,
    panelEfficiency: 21,
    systemLosses: 14,
  });

  const [calculatedOutput, setCalculatedOutput] = useState<number>(0);

  // Interaction State for "Drawing"
  const imageRef = useRef<HTMLDivElement>(null);
  const [isSelecting, setIsSelecting] = useState(false);
  const [selectionStart, setSelectionStart] = useState<{x: number, y: number} | null>(null);
  const [selectionBox, setSelectionBox] = useState<{top: number, left: number, width: number, height: number} | null>(null);

  // --- Calculation Logic ---
  useEffect(() => {
    if (!state.analysis) return;

    // Simple Solar Model:
    // Annual Energy = Irradiance (kWh/m2/day) * 365 * Area * Efficiency * PR
    // PR (Performance Ratio) adjusted by Temperature and System Losses
    
    const avgIrradiance = state.analysis.irradianceData.reduce((acc, curr) => acc + curr.kwh, 0) / 12;
    
    // Temperature Coefficient: approx -0.4% per degree above 25C
    const tempDiff = Math.max(0, state.analysis.weatherData.averageTempCelsius - 25);
    const tempLoss = tempDiff * 0.004; 
    
    // Cloud Cover Impact (Simplified linear reduction for the demo)
    // Irradiance data usually accounts for clouds, but we'll add a specific "System Loss" buffer based on clouds if high
    const cloudLoss = state.analysis.weatherData.averageCloudCover > 60 ? 0.05 : 0;

    const totalLosses = (config.systemLosses / 100) + tempLoss + cloudLoss;
    const performanceRatio = 1 - totalLosses;

    const panelArea = 2; // approx 2m2 per panel
    const numPanels = Math.floor(config.areaSqMeters / panelArea);
    const systemCapacitykW = (numPanels * config.panelWattage) / 1000;

    const dailyOutput = avgIrradiance * systemCapacitykW * performanceRatio;
    const annualOutputMWh = (dailyOutput * 365) / 1000;

    setCalculatedOutput(annualOutputMWh);
  }, [state.analysis, config]);


  // --- Mouse Interaction Handlers ---
  const handleMouseDown = (e: React.MouseEvent) => {
    if (!state.generatedImage) return;
    e.preventDefault();
    if (imageRef.current) {
      const rect = imageRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      setSelectionStart({ x, y });
      setIsSelecting(true);
      setSelectionBox({ top: y, left: x, width: 0, height: 0 });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isSelecting || !selectionStart || !imageRef.current) return;
    const rect = imageRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const newBox = {
      top: Math.min(selectionStart.y, y),
      left: Math.min(selectionStart.x, x),
      width: Math.abs(x - selectionStart.x),
      height: Math.abs(y - selectionStart.y)
    };
    setSelectionBox(newBox);
  };

  const handleMouseUp = () => {
    if (isSelecting && selectionBox && imageRef.current) {
      setIsSelecting(false);
      // Calculate area based on simulation scale
      // Assume the image view represents 1km x 562m (16:9 ratio approx) for simulation
      const rect = imageRef.current.getBoundingClientRect();
      const totalImageAreaM2 = 1000 * 562; // 562,000 m2
      const selectionRatio = (selectionBox.width * selectionBox.height) / (rect.width * rect.height);
      const simulatedArea = Math.round(totalImageAreaM2 * selectionRatio);
      
      setConfig(prev => ({ ...prev, areaSqMeters: simulatedArea }));
    }
  };

  // --- Main Handlers ---
  const handleSearch = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!state.locationQuery.trim()) return;

    setState(prev => ({ ...prev, status: 'analyzing', error: null, analysis: null, generatedImage: null }));
    setSelectionBox(null);

    try {
      const analysis = await analyzeLocationSolarPotential(state.locationQuery);
      setState(prev => ({ ...prev, status: 'visualizing', analysis }));
      
      const image = await generateSolarVisual(analysis);
      setState(prev => ({ ...prev, status: 'complete', generatedImage: image }));
    } catch (err: any) {
      setState(prev => ({ ...prev, status: 'error', error: err.message || "An unexpected error occurred." }));
    }
  }, [state.locationQuery]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setState(prev => ({ ...prev, locationQuery: e.target.value }));
  };

  return (
    <div className="min-h-screen flex flex-col font-sans text-slate-200 selection:bg-amber-500 selection:text-white">
      
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-gradient-to-br from-amber-400 to-orange-600 p-2 rounded-lg shadow-lg shadow-amber-900/20">
              <Sun className="h-6 w-6 text-white" />
            </div>
            <span className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-amber-400 to-orange-500">
              SolarScout AI
            </span>
          </div>
          <div className="text-xs font-mono text-slate-500 flex items-center gap-1 hidden sm:flex">
            <Cpu size={14} />
            <span>GEMINI 2.5 & 3.0 ENGINE</span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-grow max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
        
        {/* Search Section */}
        <section className="mb-10 text-center max-w-3xl mx-auto">
          <h1 className="text-4xl md:text-5xl font-extrabold text-white mb-6 tracking-tight">
            Solar Farm Feasibility Engine
          </h1>
          
          <form onSubmit={handleSearch} className="relative flex items-center max-w-xl mx-auto group">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
              <MapPin className="h-5 w-5 text-slate-500 group-focus-within:text-amber-500 transition-colors" />
            </div>
            <input
              type="text"
              className="block w-full pl-11 pr-4 py-4 bg-slate-900 border border-slate-700 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-amber-500 text-white placeholder-slate-500 shadow-lg transition-all"
              placeholder="Enter location (e.g., Yuma, AZ)"
              value={state.locationQuery}
              onChange={handleInputChange}
              disabled={state.status === 'analyzing' || state.status === 'visualizing'}
            />
            <button
              type="submit"
              disabled={state.status === 'analyzing' || state.status === 'visualizing' || !state.locationQuery}
              className="absolute right-2 top-2 bottom-2 bg-amber-500 hover:bg-amber-600 disabled:bg-slate-700 text-slate-900 font-bold px-6 rounded-lg transition-colors flex items-center gap-2"
            >
              {state.status === 'analyzing' || state.status === 'visualizing' ? (
                <Loader2 className="animate-spin h-5 w-5" />
              ) : (
                <>
                  <Search className="h-5 w-5" />
                  <span className="hidden sm:inline">Analyze</span>
                </>
              )}
            </button>
          </form>
        </section>

        {/* Loading States */}
        {(state.status === 'analyzing' || state.status === 'visualizing') && (
          <div className="flex flex-col items-center justify-center py-20 space-y-6">
            <div className="relative">
              <div className={`absolute inset-0 blur-xl opacity-20 rounded-full animate-pulse ${state.status === 'analyzing' ? 'bg-amber-500' : 'bg-blue-500'}`}></div>
              {state.status === 'analyzing' ? (
                <Loader2 className="h-16 w-16 text-amber-500 animate-spin relative z-10" />
              ) : (
                <Globe className="h-16 w-16 text-blue-500 animate-bounce relative z-10" />
              )}
            </div>
            <p className="text-slate-300 text-xl font-light tracking-wide animate-pulse">
              {state.status === 'analyzing' 
                ? "Gathering meteorological & terrain data..." 
                : "Generating satellite visualization & applying solar map..."}
            </p>
          </div>
        )}

        {state.status === 'error' && (
          <div className="bg-red-900/20 border border-red-800/50 rounded-xl p-6 text-center max-w-2xl mx-auto backdrop-blur-sm">
            <AlertTriangle className="h-10 w-10 text-red-500 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-white mb-2">Analysis Failed</h3>
            <p className="text-red-200">{state.error}</p>
          </div>
        )}

        {/* DASHBOARD */}
        {state.analysis && (state.status === 'complete' || state.status === 'visualizing') && (
          <div className="animate-fade-in grid grid-cols-1 lg:grid-cols-12 gap-6">
            
            {/* LEFT COLUMN: MAP & CALCULATOR (Col Span 8) */}
            <div className="lg:col-span-8 space-y-6">
              
              {/* Interactive Map Section */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl relative group">
                 {/* Overlay UI */}
                 <div className="absolute top-0 left-0 right-0 z-20 p-4 flex justify-between items-start pointer-events-none">
                   <div className="bg-black/60 backdrop-blur-md px-3 py-2 rounded-lg border border-white/10 pointer-events-auto">
                     <h3 className="text-white font-bold text-sm flex items-center gap-2">
                       <Globe className="h-4 w-4 text-blue-400" />
                       Satellite View
                     </h3>
                   </div>
                   <div className="bg-black/60 backdrop-blur-md px-3 py-2 rounded-lg border border-white/10 text-xs text-slate-300 flex items-center gap-2 pointer-events-auto animate-pulse">
                      <MousePointerClick className="h-4 w-4 text-amber-400" />
                      Click & Drag to measure area
                   </div>
                 </div>

                 {/* Image Container with Events */}
                 <div 
                    ref={imageRef}
                    className="relative w-full aspect-video cursor-crosshair select-none"
                    onMouseDown={handleMouseDown}
                    onMouseMove={handleMouseMove}
                    onMouseUp={handleMouseUp}
                    onMouseLeave={handleMouseUp}
                 >
                    {state.generatedImage ? (
                      <img 
                        src={state.generatedImage} 
                        alt="Solar Farm Simulation" 
                        className="w-full h-full object-cover"
                        draggable={false}
                      />
                    ) : (
                       <div className="w-full h-full flex items-center justify-center bg-slate-800">
                          <Loader2 className="h-10 w-10 animate-spin text-slate-600" />
                       </div>
                    )}
                    
                    {/* Selection Box Overlay */}
                    {selectionBox && (
                      <div 
                        className="absolute border-2 border-amber-400 bg-amber-400/20 backdrop-brightness-110 z-10"
                        style={{
                          top: selectionBox.top,
                          left: selectionBox.left,
                          width: selectionBox.width,
                          height: selectionBox.height
                        }}
                      >
                        <div className="absolute -bottom-6 left-0 bg-amber-500 text-slate-900 text-[10px] font-bold px-1 rounded">
                           {Math.round((selectionBox.width * selectionBox.height) * 0.5)} m² (est)
                        </div>
                      </div>
                    )}
                 </div>
              </div>

              {/* Solar Calculator */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl">
                <div className="flex items-center gap-2 mb-6 border-b border-slate-800 pb-4">
                  <Settings2 className="h-5 w-5 text-amber-400" />
                  <h2 className="text-xl font-bold text-white">Production Estimator</h2>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                  {/* Inputs */}
                  <div className="space-y-4 md:col-span-1">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Total Farm Area (m²)</label>
                      <div className="relative">
                        <input 
                          type="number" 
                          value={config.areaSqMeters}
                          onChange={(e) => setConfig(prev => ({...prev, areaSqMeters: Number(e.target.value)}))}
                          className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-white focus:ring-amber-500 focus:border-amber-500"
                        />
                        <span className="absolute right-3 top-2.5 text-xs text-slate-500">m²</span>
                      </div>
                      <p className="text-[10px] text-slate-500 mt-1">Draw on map to auto-update</p>
                    </div>
                    
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Panel Efficiency (%)</label>
                      <input 
                         type="range" min="15" max="25" step="0.5"
                         value={config.panelEfficiency}
                         onChange={(e) => setConfig(prev => ({...prev, panelEfficiency: Number(e.target.value)}))}
                         className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-amber-500"
                      />
                      <div className="flex justify-between text-xs text-slate-400 mt-1">
                        <span>15%</span>
                        <span className="text-amber-400 font-bold">{config.panelEfficiency}%</span>
                        <span>25%</span>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Panel Wattage (W)</label>
                      <select 
                        value={config.panelWattage}
                        onChange={(e) => setConfig(prev => ({...prev, panelWattage: Number(e.target.value)}))}
                        className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-white"
                      >
                        <option value={300}>300W (Standard)</option>
                        <option value={400}>400W (High Perf)</option>
                        <option value={550}>550W (Commercial)</option>
                      </select>
                    </div>
                  </div>

                  {/* Results */}
                  <div className="md:col-span-2 bg-slate-800/30 rounded-xl p-6 flex flex-col justify-center items-center relative overflow-hidden">
                     <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-amber-400 to-orange-600"></div>
                     
                     <div className="text-center space-y-2 z-10">
                        <span className="text-slate-400 text-sm uppercase tracking-widest">Estimated Annual Production</span>
                        <div className="flex items-baseline justify-center gap-2">
                          <span className="text-5xl font-black text-white tracking-tight">
                            {calculatedOutput.toLocaleString(undefined, { maximumFractionDigits: 1 })}
                          </span>
                          <span className="text-xl text-amber-400 font-bold">MWh</span>
                        </div>
                        <div className="flex gap-4 justify-center mt-4">
                            <div className="text-xs text-slate-400 bg-slate-800 px-3 py-1 rounded-full">
                              ~{Math.floor(config.areaSqMeters / 2).toLocaleString()} Panels
                            </div>
                            <div className="text-xs text-slate-400 bg-slate-800 px-3 py-1 rounded-full">
                              Capacity: {((Math.floor(config.areaSqMeters / 2) * config.panelWattage)/1000).toFixed(1)} kWp
                            </div>
                        </div>
                     </div>
                     
                     {/* Background Decoration */}
                     <div className="absolute -right-10 -bottom-10 opacity-5">
                        <Zap className="h-40 w-40" />
                     </div>
                  </div>
                </div>
              </div>

              {/* Charts */}
               <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl">
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                     <Sun className="h-4 w-4 text-amber-500" />
                     Irradiance (kWh/m²/day)
                  </h3>
                  <IrradianceChart data={state.analysis.irradianceData} />
                </div>
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl">
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                     <BarChart3 className="h-4 w-4 text-blue-500" />
                     Energy Yield Seasonality
                  </h3>
                  <OutputChart data={state.analysis.irradianceData} />
                </div>
              </div>

            </div>

            {/* RIGHT COLUMN: ANALYSIS & WEATHER (Col Span 4) */}
            <div className="lg:col-span-4 space-y-6">
              
              {/* Location Summary */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h2 className="text-xl font-bold text-white">{state.analysis.locationName}</h2>
                    <p className="text-slate-500 text-xs mt-1 font-mono">
                      {state.analysis.latitude?.toFixed(4) ?? '0.0000'}°N, {state.analysis.longitude?.toFixed(4) ?? '0.0000'}°W
                    </p>
                  </div>
                  <div className={`px-3 py-1 rounded-full text-xs font-bold border ${
                    state.analysis.suitabilityScore > 75 ? 'bg-green-900/30 border-green-700 text-green-400' :
                    state.analysis.suitabilityScore > 50 ? 'bg-yellow-900/30 border-yellow-700 text-yellow-400' :
                    'bg-red-900/30 border-red-700 text-red-400'
                  }`}>
                    Suitability: {state.analysis.suitabilityScore}/100
                  </div>
                </div>
                <p className="text-slate-300 text-sm leading-relaxed mb-4">
                  {state.analysis.summary}
                </p>
              </div>

              {/* Weather Data Module */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl">
                <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-2 border-b border-slate-800 pb-2">
                  <CloudSun className="h-4 w-4 text-blue-400" />
                  Site Climate Analysis
                </h3>
                <div className="space-y-4">
                  
                  {/* Temp */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-orange-900/30 rounded-lg text-orange-400">
                        <ThermometerSun size={18} />
                      </div>
                      <div>
                        <p className="text-xs text-slate-500 uppercase">Avg Temperature</p>
                        <p className="text-white font-semibold">{state.analysis.weatherData.averageTempCelsius}°C</p>
                      </div>
                    </div>
                    {state.analysis.weatherData.averageTempCelsius > 30 && (
                       <span className="text-[10px] text-orange-500 bg-orange-900/20 px-2 py-1 rounded">High Heat Loss</span>
                    )}
                  </div>

                  {/* Clouds */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-slate-800 rounded-lg text-slate-400">
                        <CloudSun size={18} />
                      </div>
                      <div>
                        <p className="text-xs text-slate-500 uppercase">Cloud Cover</p>
                        <p className="text-white font-semibold">{state.analysis.weatherData.averageCloudCover}%</p>
                      </div>
                    </div>
                    <div className="w-16 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                       <div className="h-full bg-slate-400" style={{width: `${state.analysis.weatherData.averageCloudCover}%`}}></div>
                    </div>
                  </div>

                  {/* Rain */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-blue-900/30 rounded-lg text-blue-400">
                        <Droplets size={18} />
                      </div>
                      <div>
                        <p className="text-xs text-slate-500 uppercase">Precipitation</p>
                        <p className="text-white font-semibold">{state.analysis.weatherData.precipitationChance}% Chance</p>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 mt-3 border-t border-slate-800">
                     <span className="text-xs text-slate-500">Climate Zone: </span>
                     <span className="text-xs text-slate-300">{state.analysis.weatherData.climateZone}</span>
                  </div>
                </div>
              </div>

              {/* Recommendations */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl">
                <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  AI Recommendations
                </h3>
                <ul className="space-y-3">
                  {state.analysis.recommendations.map((rec, idx) => (
                    <li key={idx} className="flex items-start gap-3 text-sm text-slate-300">
                      <span className="block w-1.5 h-1.5 mt-1.5 rounded-full bg-emerald-500 flex-shrink-0" />
                      {rec}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Sources */}
              {state.analysis.sources && state.analysis.sources.length > 0 && (
                 <div className="text-xs text-slate-500 p-4">
                    <p className="font-semibold mb-2">Data Sources:</p>
                    <ul className="space-y-1">
                        {state.analysis.sources.slice(0, 4).map((s, i) => (
                            <li key={i} className="truncate">
                                <a href={s.uri} target="_blank" rel="noopener noreferrer" className="hover:text-amber-500 transition-colors flex items-center gap-1">
                                    <Globe size={10} /> {s.title}
                                </a>
                            </li>
                        ))}
                    </ul>
                 </div>
              )}

            </div>
          </div>
        )}
      </main>
      
      <footer className="border-t border-slate-800 py-8 bg-slate-950 text-center text-slate-600 text-sm">
        <p>© {new Date().getFullYear()} SolarScout AI. Integrated with Google Maps & Weather Grounding.</p>
      </footer>
    </div>
  );
};

export default App;